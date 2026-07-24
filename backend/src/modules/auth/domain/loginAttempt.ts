/**
 * Domänenobjekt für einen Login-Versuch (HC-03.4,
 * docs/specs/Authentifizierung.md, Abschnitt "Brute-Force-Schutz und Rate
 * Limiting (Konzept)"). Datensparsam: kein Klartext-Benutzername, keine
 * vollständige IP-Adresse, nur Fingerprints (siehe
 * backend/src/database/schema/loginAttempts.ts).
 */
export interface LoginAttempt {
  id: string;
  usernameFingerprint: string;
  sourceFingerprint: string;
  attemptedAt: string;
  succeeded: boolean;
}

export interface RecordLoginAttemptInput {
  usernameFingerprint: string;
  sourceFingerprint: string;
  succeeded: boolean;
}
