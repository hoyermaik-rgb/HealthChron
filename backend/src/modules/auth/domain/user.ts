import { ValidationError } from "./errors";

/**
 * Domänenobjekt für ein Benutzerkonto. Enthält bewusst kein `passwordHash`
 * -Feld: Dieser Typ ist der einzige Rückgabewert von `UserRepository` und
 * `authService`, ein fehlendes Feld verhindert auf Typebene, dass ein Hash
 * versehentlich in CLI-Ausgaben oder Logs landet (siehe Auftrag Abschnitt 9,
 * "Nicht ausgeben: ... Passwort-Hash").
 */
export interface User {
  id: string;
  username: string;
  usernameNormalized: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  passwordChangedAt: string;
  lastLoginAt: string | null;
  externalIdentityId: string | null;
}

// Konsistent mit der DB-CHECK-Constraint `users_username_max_length`
// (backend/src/database/schema/users.ts).
export const USERNAME_MAX_LENGTH = 255;

/**
 * Zentrale, deterministische Normalisierung von Anmeldenamen: trimmen,
 * zusammenhängende Leerzeichen vereinheitlichen, Kleinschreibung für den
 * Vergleich — wie in `backend/src/database/schema/users.ts` (Kommentar zu
 * `username_normalized`) und analog zu
 * `modules/masterData/domain/specialty.ts#normalizeSpecialtyName`
 * beschrieben. Nutzt `toLocaleLowerCase("de-DE")` für korrekte Behandlung
 * deutscher Umlaute.
 */
export function normalizeUsername(username: string): string {
  return username.trim().replace(/\s+/g, " ").toLocaleLowerCase("de-DE");
}

export function validateUsername(username: string): void {
  if (username.trim().length === 0) {
    throw new ValidationError("username must not be empty");
  }
  if (username.length > USERNAME_MAX_LENGTH) {
    throw new ValidationError(`username must not exceed ${USERNAME_MAX_LENGTH} characters`);
  }
}
