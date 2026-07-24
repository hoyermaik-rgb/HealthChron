import type { AppDb } from "../../database/connection";
import { hashPassword } from "./domain/passwordHash";
import { validatePassword } from "./domain/passwordPolicy";
import { normalizeUsername, validateUsername, type User } from "./domain/user";
import { InvalidStateError, NotFoundError } from "./domain/errors";
import { UserRepository } from "./repositories/userRepository";

export interface SetupInitialUserInput {
  username: string;
  password: string;
}

export interface ResetPasswordInput {
  username: string;
  password: string;
}

/**
 * Orchestriert die Ersteinrichtung: Validierung vor teurem Hashing (kein
 * unnötiger Argon2id-Aufwand für offensichtlich ungültige Eingaben), dann
 * Hash-Erzeugung, dann Persistierung. Der frühe `hasAnyUser()`-Check ist
 * eine Effizienzabkürzung; die maßgebliche, race-sichere Prüfung liegt in
 * `UserRepository.createInitialUser` (Auftrag Abschnitt 3).
 *
 * Keine Login-Logik (folgt HC-03.4).
 */
export async function setupInitialUser(db: AppDb, input: SetupInitialUserInput): Promise<User> {
  validateUsername(input.username);
  validatePassword(input.password);

  const repository = new UserRepository(db);
  if (repository.hasAnyUser()) {
    throw new InvalidStateError("The initial user has already been set up");
  }

  const usernameNormalized = normalizeUsername(input.username);
  const passwordHash = await hashPassword(input.password);

  return repository.createInitialUser({
    username: input.username,
    usernameNormalized,
    passwordHash,
  });
}

/**
 * Passwort-Wiederherstellung (docs/specs/Authentifizierung.md): ersetzt den
 * Hash eines bestehenden Kontos durch einen neuen. Prüft die Existenz des
 * Benutzers vor dem Hashing (kein unnötiger Argon2id-Aufwand für einen
 * unbekannten Anmeldenamen); `UserRepository.resetPassword` prüft erneut,
 * maßgeblich innerhalb derselben Transaktion wie das Update.
 */
export async function resetPassword(db: AppDb, input: ResetPasswordInput): Promise<User> {
  validateUsername(input.username);
  validatePassword(input.password);

  const repository = new UserRepository(db);
  const usernameNormalized = normalizeUsername(input.username);

  const existing = repository.getByUsernameNormalized(usernameNormalized);
  if (!existing) {
    throw new NotFoundError(`User "${input.username}" was not found`);
  }

  const passwordHash = await hashPassword(input.password);
  return repository.resetPassword(usernameNormalized, passwordHash);
}
