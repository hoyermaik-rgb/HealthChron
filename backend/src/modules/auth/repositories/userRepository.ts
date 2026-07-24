import { eq, sql } from "drizzle-orm";
import type { AppDb } from "../../../database/connection";
import { users } from "../../../database/schema";
import { withTransaction } from "../../../database/transactions";
import { generateId } from "../../../services/id";
import { nowIso } from "../../../services/time";
import { InvalidStateError, NotFoundError, mapDatabaseError } from "../domain/errors";
import type { User } from "../domain/user";
import { toUser } from "./mappers";

export interface CreateInitialUserInput {
  username: string;
  usernameNormalized: string;
  passwordHash: string;
}

/**
 * Datenzugriff für `users` (HC-03.3). Rein synchron wie alle übrigen
 * Repositories im Projekt (better-sqlite3, siehe ADR-006) — Argon2id-Hashing
 * ist asynchron und liegt bewusst außerhalb dieser Klasse, in
 * `modules/auth/authService.ts` (Auftrag Abschnitt 5, "klar getrennte
 * Funktionen").
 *
 * Setzt keine Login-, Sitzungs- oder Rehash-Logik um (folgt erst HC-03.4).
 */
export class UserRepository {
  constructor(private readonly db: AppDb) {}

  hasAnyUser(): boolean {
    const row = this.db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .get();
    return (row?.count ?? 0) > 0;
  }

  getById(id: string): User {
    const row = this.db.select().from(users).where(eq(users.id, id)).get();
    if (!row) {
      throw new NotFoundError(`User with id "${id}" was not found`);
    }
    return toUser(row);
  }

  getByUsernameNormalized(usernameNormalized: string): User | undefined {
    const row = this.db
      .select()
      .from(users)
      .where(eq(users.usernameNormalized, usernameNormalized))
      .get();
    return row ? toUser(row) : undefined;
  }

  /**
   * Liefert die für die Anmeldeprüfung nötigen Felder inklusive Passwort-Hash
   * (HC-03.4, `loginService`). Bewusste, eng begrenzte Ausnahme vom Prinzip
   * "kein `passwordHash` nach außen" (siehe `domain/user.ts`): Ohne den Hash
   * kann `loginService` kein `verifyPassword` aufrufen. Der Rückgabetyp ist
   * absichtlich kein `User`, sondern eine eigene, minimale Form nur für diesen
   * einen Verwendungszweck — kein anderer Aufrufer soll versehentlich an einen
   * Hash gelangen, nur weil er `User` erwartet hätte.
   */
  getCredentialsByUsernameNormalized(
    usernameNormalized: string,
  ): { id: string; passwordHash: string; active: boolean } | undefined {
    const row = this.db
      .select({ id: users.id, passwordHash: users.passwordHash, active: users.active })
      .from(users)
      .where(eq(users.usernameNormalized, usernameNormalized))
      .get();
    return row;
  }

  /**
   * Legt das initiale Benutzerkonto an. Die "genau ein Benutzer"-Regel
   * (docs/specs/Authentifizierung.md, "Einzelnutzerregel") ist keine
   * Datenbank-Constraint, sondern wird hier erzwungen — Prüfung und Insert
   * laufen in derselben Transaktion, damit kein halbfertiger Zustand und
   * kein Race Condition zwischen Prüfung und Schreibzugriff entsteht
   * (Auftrag Abschnitt 3, "bei Fehlern keine halbfertigen Datensätze",
   * "atomarer Ablauf").
   */
  createInitialUser(input: CreateInitialUserInput): User {
    return withTransaction(this.db, (tx) => {
      const existing = tx
        .select({ count: sql<number>`count(*)` })
        .from(users)
        .get();
      if ((existing?.count ?? 0) > 0) {
        throw new InvalidStateError("The initial user has already been set up");
      }

      const id = generateId();
      const timestamp = nowIso();

      try {
        tx.insert(users)
          .values({
            id,
            username: input.username,
            usernameNormalized: input.usernameNormalized,
            passwordHash: input.passwordHash,
            active: true,
            createdAt: timestamp,
            updatedAt: timestamp,
            passwordChangedAt: timestamp,
          })
          .run();
      } catch (error) {
        throw mapDatabaseError(error, "UserRepository.createInitialUser");
      }

      const row = tx.select().from(users).where(eq(users.id, id)).get();
      return toUser(row!);
    });
  }

  /**
   * Ersetzt den Passwort-Hash eines bestehenden Benutzers durch einen neuen
   * (Passwort-Wiederherstellung, docs/specs/Authentifizierung.md). Kein
   * Zurücklesen oder Anzeigen des alten Passworts, kein reversibles
   * Speichern — der alte Hash wird schlicht überschrieben.
   */
  resetPassword(usernameNormalized: string, newPasswordHash: string): User {
    return withTransaction(this.db, (tx) => {
      const row = tx
        .select()
        .from(users)
        .where(eq(users.usernameNormalized, usernameNormalized))
        .get();
      if (!row) {
        throw new NotFoundError(`User "${usernameNormalized}" was not found`);
      }

      const timestamp = nowIso();
      try {
        tx.update(users)
          .set({
            passwordHash: newPasswordHash,
            passwordChangedAt: timestamp,
            updatedAt: timestamp,
          })
          .where(eq(users.id, row.id))
          .run();
      } catch (error) {
        throw mapDatabaseError(error, "UserRepository.resetPassword");
      }

      const updated = tx.select().from(users).where(eq(users.id, row.id)).get();
      return toUser(updated!);
    });
  }

  /**
   * Ersetzt den gespeicherten Passwort-Hash durch einen neu berechneten Hash
   * desselben Passworts (transparentes Argon2id-Rehashing bei veränderten
   * Kostenparametern, HC-03.4). Rührt bewusst `password_changed_at` nicht an:
   * Diese Spalte bedeutet "das tatsächliche Passwort des Benutzers hat sich
   * geändert", nicht "der gespeicherte Hash wurde neu berechnet" — anders
   * als bei `resetPassword` (oben), das den bestehenden CLI-Wiederherstellungs-
   * Pfad abbildet und `password_changed_at` deshalb korrekt mit aktualisiert.
   */
  updatePasswordHash(userId: string, newPasswordHash: string): User {
    this.getById(userId);

    const timestamp = nowIso();
    try {
      this.db
        .update(users)
        .set({ passwordHash: newPasswordHash, updatedAt: timestamp })
        .where(eq(users.id, userId))
        .run();
    } catch (error) {
      throw mapDatabaseError(error, "UserRepository.updatePasswordHash");
    }

    return this.getById(userId);
  }

  /**
   * Vermerkt einen erfolgreichen Login-Zeitpunkt (HC-03.4).
   */
  recordSuccessfulLogin(userId: string): User {
    this.getById(userId);

    const timestamp = nowIso();
    try {
      this.db
        .update(users)
        .set({ lastLoginAt: timestamp, updatedAt: timestamp })
        .where(eq(users.id, userId))
        .run();
    } catch (error) {
      throw mapDatabaseError(error, "UserRepository.recordSuccessfulLogin");
    }

    return this.getById(userId);
  }
}
