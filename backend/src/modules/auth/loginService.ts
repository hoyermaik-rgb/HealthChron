import { createHash } from "node:crypto";
import type { AppDb } from "../../database/connection";
import { nowIso } from "../../services/time";
import { InvalidCredentialsError, RateLimitedError } from "./domain/errors";
import {
  getDummyPasswordHash,
  hashPassword,
  passwordNeedsRehash,
  verifyPassword,
} from "./domain/passwordHash";
import { generateCsrfToken, hashCsrfToken } from "./domain/csrfToken";
import { generateSessionToken, hashSessionToken } from "./domain/sessionToken";
import { addHoursIso, addMinutesIso, capIdleExpiry } from "./domain/sessionExpiry";
import { isRateLimited, computeRetryAfterSeconds, type RateLimitConfig } from "./domain/rateLimit";
import { createInFlightAttemptTracker } from "./domain/inFlightAttempts";
import { normalizeUsername, type User } from "./domain/user";
import { LoginAttemptRepository } from "./repositories/loginAttemptRepository";
import { SessionRepository } from "./repositories/sessionRepository";
import { UserRepository } from "./repositories/userRepository";

export interface LoginInput {
  username: string;
  password: string;
  /** Für das Login-Versuchs-Fingerprinting, siehe Kommentar unten. */
  sourceIp: string;
}

export interface SessionDurations {
  idleMinutes: number;
  absoluteHours: number;
}

export type { RateLimitConfig };

export interface LoginSuccess {
  user: User;
  /** Klartext-Session-Token — der Aufrufer (Router) baut daraus das Cookie. */
  sessionToken: string;
  /** Klartext-CSRF-Token — geht in den Response-Body (ADR-007). */
  csrfToken: string;
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

// Modul-weite Singletons (siehe domain/inFlightAttempts.ts, Risiko 39):
// müssen über gleichzeitige `login()`-Aufrufe innerhalb desselben Prozesses
// hinweg geteilt sein, das ist hier kein Zustand pro Aufruf.
const inFlightUserFailures = createInFlightAttemptTracker();
const inFlightSourceAttempts = createInFlightAttemptTracker();

/**
 * Login-Orchestrierung (HC-03.4, docs/specs/Authentifizierung.md,
 * "Fachliche Anforderungen"). Bewusst KEIN `validateUsername`/Passwort-
 * Policy-Check auf die Eingabe: Diese Prüfungen gehören zur Kontoanlage/
 * -wiederherstellung (siehe authService.ts), nicht zur Anmeldeprüfung — ein
 * Login-Versuch mit z. B. zu kurzem Passwort muss identisch wie ein falsches
 * Passwort behandelt werden, sonst verrät die Antwort Details der
 * Passwort-Policy.
 *
 * Wirft bei jeder der drei möglichen Fehlerursachen (unbekannter
 * Anmeldename, falsches Passwort, deaktiviertes Konto) denselben
 * `InvalidCredentialsError` — der Router unterscheidet diese Ursachen
 * niemals in der HTTP-Antwort.
 */
export async function login(
  db: AppDb,
  input: LoginInput,
  sessionDurations: SessionDurations,
  rateLimitConfig: RateLimitConfig,
): Promise<LoginSuccess> {
  const usernameNormalized = normalizeUsername(input.username);
  const usernameFingerprint = sha256Hex(usernameNormalized);
  const sourceFingerprint = sha256Hex(input.sourceIp);
  const loginAttemptRepository = new LoginAttemptRepository(db);

  // Rate-Limiting-Prüfung (HC-03.5) läuft VOR jedem teuren Schritt
  // (Credentials-Lookup, Argon2id-Verify) — sowohl aus Effizienzgründen als
  // auch, weil die 429-Antwort ohnehin nicht von der Existenz des
  // Anmeldenamens abhängen darf: Beide Zähler-Abfragen (unten) laufen für
  // existierende und nicht-existierende Anmeldenamen identisch, es entsteht
  // dadurch kein zusätzlicher Timing-Seitenkanal zur Benutzername-
  // Enumeration.
  //
  // Bewusst keine Migration für einen zusammengesetzten
  // (source_fingerprint, attempted_at)-Index (siehe Database-Engineer-
  // Meldung, HC-03.5-Analyse): Bei Einzelnutzerbetrieb (ADR-004) und durch
  // die neue Bereinigungs-CLI beschränkter Tabellengröße ist der
  // bestehende Einzelspalten-Index ausreichend — ein zusammengesetzter
  // Index wäre eine Optimierung ohne aktuellen Bedarfsnachweis ("keine
  // Migration aus Bequemlichkeit").
  const now = nowIso();
  const userSinceIso = addMinutesIso(now, -rateLimitConfig.userWindowMinutes);
  const sourceSinceIso = addMinutesIso(now, -rateLimitConfig.sourceWindowMinutes);
  // Zu den DB-Zählern werden die aktuell noch "in Flight" befindlichen
  // Versuche (reserviert, aber noch nicht geschrieben) desselben Prozesses
  // addiert (Risiko 39): Ohne das könnten mehrere gleichzeitig eintreffende
  // Anfragen alle denselben, noch nicht aktualisierten DB-Zählerstand lesen,
  // da der DB-Schreibzugriff erst nach dem unten folgenden, asynchronen
  // `verifyPassword`-Aufruf erfolgt.
  const userFailures =
    loginAttemptRepository.countRecentFailures(usernameFingerprint, userSinceIso) +
    inFlightUserFailures.get(usernameFingerprint);
  const sourceAttempts =
    loginAttemptRepository.countRecentAttempts(sourceFingerprint, sourceSinceIso) +
    inFlightSourceAttempts.get(sourceFingerprint);

  if (isRateLimited({ userFailures, sourceAttempts }, rateLimitConfig)) {
    // Auch ein durch Rate Limiting abgelehnter Versuch wird protokolliert
    // (Audit-Vollständigkeit) — erfolgreiche Logins löschen ohnehin nie
    // vorhandene Einträge, ebenso wenig darf ein abgelehnter Versuch die
    // Aufzeichnung lückenhaft machen. Rein synchroner Ablauf bis hierher,
    // daher ohne eigene Reservierung race-frei.
    loginAttemptRepository.record({ usernameFingerprint, sourceFingerprint, succeeded: false });
    throw new RateLimitedError(computeRetryAfterSeconds(rateLimitConfig));
  }

  const userRepository = new UserRepository(db);
  const credentials = userRepository.getCredentialsByUsernameNormalized(usernameNormalized);

  // Reservierung unmittelbar vor dem asynchronen, teuren Prüfschritt und
  // noch vor jedem `await` gesetzt (Risiko 39) — das schließt die Lücke
  // zwischen dem Zähler-Read oben und dem Audit-Write unten für alle
  // innerhalb desselben Prozesses gleichzeitig eintreffenden Anfragen.
  // `inFlightUserFailures` reserviert optimistisch, als würde der Versuch
  // fehlschlagen: Der tatsächliche Ausgang ist an dieser Stelle noch nicht
  // bekannt, und ein zu niedriger Zwischenstand wäre genau die Lücke, die
  // hier geschlossen werden soll. Bewusst in Kauf genommener Nebeneffekt:
  // mehrere echt gleichzeitige, letztlich erfolgreiche Login-Versuche
  // desselben Kontos könnten dadurch in seltenen Fällen einen der Versuche
  // vorübergehend als rate-limitiert ablehnen, bevor sich der Zähler nach
  // Abschluss der laufenden Versuche wieder korrigiert.
  inFlightSourceAttempts.reserve(sourceFingerprint);
  inFlightUserFailures.reserve(usernameFingerprint);

  let succeeded: boolean;
  try {
    if (!credentials) {
      // Zeitsicherer Pfad gegen Benutzername-Enumeration (siehe
      // domain/passwordHash.ts#getDummyPasswordHash): Auch bei unbekanntem
      // Anmeldenamen wird eine Argon2id-Prüfung durchgeführt, das Ergebnis
      // aber verworfen — nur die Antwortzeit zählt hier.
      await verifyPassword(await getDummyPasswordHash(), input.password);
      succeeded = false;
    } else {
      const passwordValid = await verifyPassword(credentials.passwordHash, input.password);
      succeeded = passwordValid && credentials.active;
    }
  } finally {
    // Freigabe unmittelbar vor dem synchronen DB-Write unten, ohne
    // dazwischenliegenden `await` — für gleichzeitig eintreffende Anfragen
    // damit ununterscheidbar davon, ob die Freigabe vor oder nach dem Write
    // erfolgt (kein erneutes Zeitfenster).
    inFlightSourceAttempts.release(sourceFingerprint);
    inFlightUserFailures.release(usernameFingerprint);
  }

  // Immer protokollieren, unabhängig vom Ergebnis (Auftrag HC-03.4/HC-03.5).
  // Nur Fingerprints, kein Klartext-Anmeldename und keine volle IP-Adresse
  // (siehe domain/loginAttempt.ts).
  loginAttemptRepository.record({ usernameFingerprint, sourceFingerprint, succeeded });

  if (!succeeded || !credentials) {
    throw new InvalidCredentialsError("Invalid username or password");
  }

  // Transparentes Rehashing bei veränderten Argon2id-Kostenparametern
  // (HC-03.4). Best-effort: Ein Fehlschlag hier ist eine verpasste
  // Optimierung, kein Grund, den ansonsten erfolgreichen Login abzulehnen.
  if (passwordNeedsRehash(credentials.passwordHash)) {
    try {
      const newHash = await hashPassword(input.password);
      userRepository.updatePasswordHash(credentials.id, newHash);
    } catch {
      // Bewusst ignoriert, siehe Kommentar oben.
    }
  }

  const user = userRepository.recordSuccessfulLogin(credentials.id);

  const sessionToken = generateSessionToken();
  const csrfToken = generateCsrfToken();
  // Wiederverwendet den zu Funktionsbeginn erfassten Zeitpunkt (siehe oben,
  // Rate-Limit-Fensterberechnung) statt eines zweiten `nowIso()`-Aufrufs —
  // die Differenz (Dauer der Argon2id-Prüfung/des Rehash, wenige hundert
  // Millisekunden) ist für Idle-/Absolut-Zeitfenster im Minuten-/
  // Stundenbereich irrelevant.
  const absoluteExpiresAt = addHoursIso(now, sessionDurations.absoluteHours);
  // Deckeln wie in sessionCheckMiddleware.ts: eine (Fehl-)Konfiguration mit
  // idleMinutes > absoluteHours*60 darf nicht die DB-CHECK-Constraint
  // `sessions_idle_not_after_absolute` verletzen (siehe domain/sessionExpiry.ts).
  const idleExpiresAt = capIdleExpiry(
    addMinutesIso(now, sessionDurations.idleMinutes),
    absoluteExpiresAt,
  );

  new SessionRepository(db).create({
    userId: credentials.id,
    sessionTokenHash: hashSessionToken(sessionToken),
    csrfTokenHash: hashCsrfToken(csrfToken),
    idleExpiresAt,
    absoluteExpiresAt,
  });

  return { user, sessionToken, csrfToken };
}
