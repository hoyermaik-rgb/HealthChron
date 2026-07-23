import { ValidationError } from "./errors";

/**
 * Zentrale, wiederverwendbare Feldvalidierung für die Stammdaten-Repositories
 * (HC-02.4, Auftrag Abschnitt 16). Bewusst ohne zusätzliche
 * Validierungsbibliothek: die Regeln sind einfach genug, um mit
 * Standard-TypeScript und regulären Ausdrücken sauber testbar zu bleiben
 * (siehe docs/ENTSCHEIDUNGEN.md ADR-006, Begründung gegen zusätzliche
 * Abhängigkeiten ohne konkreten Bedarf).
 *
 * Diese Prüfungen sind eine zweite, an der Repository-Grenze wirksame
 * Verteidigungslinie zusätzlich zu den bestehenden Datenbank-`CHECK`-
 * Constraints (HC-02.2) — beide Ebenen bleiben unabhängig voneinander gültig.
 */

// Konsistent mit der Datenbank-Prüfung `LIKE '%_@_%.%'` (siehe
// backend/src/database/schema/doctors.ts): mindestens ein Zeichen vor "@",
// mindestens ein Zeichen zwischen "@" und ".", mindestens ein Zeichen danach.
const EMAIL_PATTERN = /^.+@.+\..+$/;
const UI_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;
const COUNTRY_CODE_PATTERN = /^[A-Za-z]{2}$/;
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export const FIELD_MAX_LENGTH = {
  shortText: 200,
  email: 254,
  phone: 50,
  website: 2048,
  notes: 4000,
  postalCode: 20,
  houseNumber: 20,
  additionalInformation: 500,
} as const;

export function requireNonEmpty(value: string, field: string, maxLength: number): string {
  if (value.trim().length === 0) {
    throw new ValidationError(`${field} must not be empty`);
  }
  if (value.length > maxLength) {
    throw new ValidationError(`${field} must not exceed ${maxLength} characters`);
  }
  return value;
}

export function validateMaxLength(value: string, field: string, maxLength: number): string {
  if (value.length > maxLength) {
    throw new ValidationError(`${field} must not exceed ${maxLength} characters`);
  }
  return value;
}

export function validateEmail(value: string, field = "email"): string {
  validateMaxLength(value, field, FIELD_MAX_LENGTH.email);
  if (!EMAIL_PATTERN.test(value)) {
    throw new ValidationError(`${field} has an implausible shape`);
  }
  return value;
}

export function validateUiColor(value: string, field = "uiColor"): string {
  if (!UI_COLOR_PATTERN.test(value)) {
    throw new ValidationError(`${field} must be a hex color in the form #RRGGBB`);
  }
  return value;
}

export function validateCountryCode(value: string, field = "countryCode"): string {
  if (!COUNTRY_CODE_PATTERN.test(value)) {
    throw new ValidationError(`${field} must be an ISO-3166-1 alpha-2 code`);
  }
  return value;
}

export function validateWebsite(value: string, field = "website"): string {
  validateMaxLength(value, field, FIELD_MAX_LENGTH.website);
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ValidationError(`${field} must be a valid URL`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ValidationError(`${field} must use http or https`);
  }
  return value;
}

/**
 * Reines Kalenderdatum ohne Uhrzeit (`YYYY-MM-DD`), siehe ADR-006 und
 * docs/specs/Stammdaten.md, Abschnitt "ID- und Zeitstrategie".
 *
 * Prüft die Kalendergültigkeit manuell über `Date.UTC` und einen
 * Rück-Vergleich der Komponenten: `Date.parse`/`new Date(...)` "rollen"
 * ungültige Tage wie den 30. Februar stillschweigend auf den nächsten
 * gültigen Tag (2. März) statt einen Fehler zu liefern und würden ungültige
 * Daten sonst unbemerkt akzeptieren.
 */
export function validateDateOnly(value: string, field: string): string {
  const match = DATE_ONLY_PATTERN.exec(value);
  if (!match) {
    throw new ValidationError(`${field} must be an ISO calendar date (YYYY-MM-DD)`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  const isValidCalendarDate =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;

  if (!isValidCalendarDate) {
    throw new ValidationError(`${field} is not a valid calendar date`);
  }

  return value;
}

export function validateDateRange(
  validFrom: string,
  validUntil: string | null,
  fromField: string,
  untilField: string,
): void {
  validateDateOnly(validFrom, fromField);
  if (validUntil === null) {
    return;
  }
  validateDateOnly(validUntil, untilField);
  if (validUntil < validFrom) {
    throw new ValidationError(`${untilField} must not be before ${fromField}`);
  }
}
