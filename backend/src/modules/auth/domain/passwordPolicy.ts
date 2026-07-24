import { ValidationError } from "./errors";

/**
 * Passwortregeln (HC-03.3). `docs/specs/Authentifizierung.md` legt dafür
 * keine konkreten Grenzwerte fest (siehe "Offene Fragen" — dort nur
 * Argon2id-Parameter als offen genannt), daher hier bewusst dokumentiert
 * statt stillschweigend angenommen:
 *
 * - Mindestlänge 12 Zeichen: kein Mehrbenutzer-/MFA-System (ADR-002/-007),
 *   daher höher als der absolute NIST-SP-800-63B-Mindestwert (8) für ein
 *   alleiniges, hochsensibles Verwaltungskonto.
 * - Maximallänge 256 Zeichen: unterstützt lange Passphrasen großzügig,
 *   begrenzt aber Eingabegröße gegen Ressourcenmissbrauch (Argon2-Hashing
 *   kostet mit der Eingabelänge, siehe Auftrag Abschnitt 4).
 * - Keine erzwungene Zeichenklassen-Mischung, keine stille Kürzung, keine
 *   Normalisierung: Das Passwort wird unverändert an `hashPassword`
 *   weitergereicht (siehe domain/passwordHash.ts).
 */
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 256;

/**
 * Prüft nur Länge und Nicht-Leere. Bewusst kein `.trim()` vor der
 * Leer-Prüfung und keine sonstige Veränderung des Werts: Ein
 * ausschließlich aus Leerzeichen bestehendes Passwort ist technisch nicht
 * leer (Länge > 0) und wird nicht stillschweigend abgelehnt oder verändert
 * (siehe Auftrag Abschnitt 4, "keine Normalisierung oder Veränderung des
 * Passworts").
 */
export function validatePassword(password: string): void {
  if (password.length === 0) {
    throw new ValidationError("password must not be empty");
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    throw new ValidationError(`password must be at least ${PASSWORD_MIN_LENGTH} characters`);
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    throw new ValidationError(`password must not exceed ${PASSWORD_MAX_LENGTH} characters`);
  }
}
