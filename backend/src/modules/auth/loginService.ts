import { createHash } from "node:crypto";
import type { AppDb } from "../../database/connection";
import { nowIso } from "../../services/time";
import { InvalidCredentialsError } from "./domain/errors";
import {
  getDummyPasswordHash,
  hashPassword,
  passwordNeedsRehash,
  verifyPassword,
} from "./domain/passwordHash";
import { generateCsrfToken, hashCsrfToken } from "./domain/csrfToken";
import { generateSessionToken, hashSessionToken } from "./domain/sessionToken";
import { addHoursIso, addMinutesIso, capIdleExpiry } from "./domain/sessionExpiry";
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
): Promise<LoginSuccess> {
  const usernameNormalized = normalizeUsername(input.username);
  const userRepository = new UserRepository(db);
  const credentials = userRepository.getCredentialsByUsernameNormalized(usernameNormalized);

  let succeeded: boolean;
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

  // Immer protokollieren, unabhängig vom Ergebnis (Auftrag HC-03.4). Nur
  // Fingerprints, kein Klartext-Anmeldename und keine volle IP-Adresse
  // (siehe domain/loginAttempt.ts). Die eigentliche Rate-Limiting-*Policy*
  // auf Basis dieser Daten ist HC-03.5 — dieser Schritt zeichnet nur auf.
  new LoginAttemptRepository(db).record({
    usernameFingerprint: sha256Hex(usernameNormalized),
    sourceFingerprint: sha256Hex(input.sourceIp),
    succeeded,
  });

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
  const now = nowIso();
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
