import { argon2id, hash, needsRehash, verify } from "argon2";

/**
 * Zentrale Argon2id-Parameter (HC-03.3, ADR-007). ADR-007 legt Argon2id als
 * Algorithmus fest, überlässt die konkreten Kostenparameter jedoch
 * ausdrücklich diesem Schritt (siehe docs/specs/Authentifizierung.md,
 * "Offene Fragen" Punkt 2).
 *
 * Werte entsprechen der OWASP Password Storage Cheat Sheet-Mindestempfehlung
 * für Argon2id (m=19456 KiB / 19 MiB, t=2, p=1): ein dokumentierter,
 * reproduzierbarer Ausgangspunkt, der auch auf bescheidener
 * Selbsthosting-Hardware (siehe ADR-004, "selbst gehostet") ohne
 * unkontrollierten Ressourcenverbrauch läuft. Höhere Kosten (mehr Speicher
 * und/oder Zeit) sind eine spätere, bewusste Entscheidung, keine stille
 * Annahme.
 *
 * Der volle PHC-String (inkl. Algorithmus, Version, Parametern und Salt)
 * wird von `hash()` erzeugt und unverändert in `users.password_hash`
 * gespeichert — kein separates Salt-Feld (siehe
 * docs/specs/Authentifizierung.md, "Passwortstrategie").
 */
export const ARGON2_OPTIONS = {
  type: argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

/**
 * Erzeugt einen Argon2id-PHC-String aus einem Klartextpasswort. Das Salt
 * wird von der Bibliothek zufällig erzeugt (kein globales, festes Salt).
 */
export async function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

/**
 * Prüft ein Klartextpasswort gegen einen gespeicherten PHC-String.
 * Beschädigte oder anderweitig ungültige Hashes werden kontrolliert als
 * "nicht passend" behandelt (keine Exception nach außen) — siehe Auftrag
 * Abschnitt 10, "ungültige oder beschädigte Hashes werden kontrolliert
 * behandelt".
 */
export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

/**
 * Erkennt, ob ein gespeicherter Hash mit schwächeren als den aktuellen
 * `ARGON2_OPTIONS` erzeugt wurde (z. B. nach einer künftigen Anhebung der
 * Parameter). Reine Prüfung der im PHC-String kodierten Parameter, kein
 * Zugriff auf das Klartextpasswort nötig. Keine Login-Logik: die
 * eigentliche Rehash-Durchführung (Hash bei erfolgreichem Login neu
 * erzeugen) ist Teil von HC-03.4.
 */
export function passwordNeedsRehash(passwordHash: string): boolean {
  return needsRehash(passwordHash, ARGON2_OPTIONS);
}

/**
 * Liefert einen vorab berechneten Argon2id-Hash eines festen,
 * bedeutungslosen Platzhalterworts (HC-03.4). Zweck: In `loginService`
 * (Backend Engineer) gegen diesen Dummy-Hash `verifyPassword` aufrufen,
 * wenn der eingegebene Anmeldename nicht existiert, statt sofort
 * abzulehnen — so bleibt die Antwortzeit bei unbekanntem und bekanntem
 * Anmeldenamen vergleichbar (Timing-sicherer Schutz gegen
 * Benutzername-Enumeration).
 *
 * Lazily gecacht statt als Modul-Level-`await`: Dieses Backend kompiliert
 * nach CommonJS (siehe backend/tsconfig.json), das kein Top-Level-Await
 * kennt, und es gibt im Projekt kein bestehendes Muster für asynchrone
 * Modul-Initialisierung. Die erste Anfrage zahlt einmalig die
 * Argon2id-Kosten, alle folgenden erhalten den gecachten Hash.
 */
let dummyPasswordHash: string | undefined;

export async function getDummyPasswordHash(): Promise<string> {
  if (dummyPasswordHash === undefined) {
    dummyPasswordHash = await hashPassword(
      "a fixed placeholder value that is never a real user password",
    );
  }
  return dummyPasswordHash;
}
