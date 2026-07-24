import { createHash, randomBytes } from "node:crypto";

/**
 * CSRF-Token-Erzeugung und -Hashing (HC-03.4, ADR-007,
 * docs/specs/Authentifizierung.md, Abschnitt "CSRF-Strategie (Konzept)").
 * Dieselbe Erzeugungs- und Hashing-Strategie wie beim Session-Token
 * (`sessionToken.ts`): CSPRNG-Klartext-Token, SHA-256-Hash zur Speicherung
 * in `sessions.csrf_token_hash`.
 *
 * HC-03.4 erzeugt das CSRF-Token nur (pro Sitzung, sitzungsgebunden nach
 * ADR-007). Die tatsächliche Prüfung eingehender Anfragen gegen dieses
 * Token ist bewusst nicht Teil dieser Datei und nicht Teil von HC-03.4 —
 * das ist HC-03.5-Scope (siehe docs/specs/Authentifizierung.md,
 * "Nicht Bestandteil dieses Schritts"). Absichtlich keine
 * `verifyCsrfToken`-Funktion hier.
 */
export function generateCsrfToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashCsrfToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
