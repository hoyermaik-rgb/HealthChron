import { eq } from "drizzle-orm";
import type { AppDb } from "../../../database/connection";
import { loginAttempts } from "../../../database/schema";
import { generateId } from "../../../services/id";
import { nowIso } from "../../../services/time";
import { mapDatabaseError } from "../domain/errors";
import type { LoginAttempt, RecordLoginAttemptInput } from "../domain/loginAttempt";
import { toLoginAttempt } from "./sessionMappers";

/**
 * Datenzugriff für `login_attempts` (HC-03.4). Append-only: Kein Update,
 * kein Delete — Bereinigung ist erst HC-03.5 (siehe
 * backend/src/database/schema/loginAttempts.ts).
 */
export class LoginAttemptRepository {
  constructor(private readonly db: AppDb) {}

  record(input: RecordLoginAttemptInput): LoginAttempt {
    const id = generateId();
    const timestamp = nowIso();

    try {
      this.db
        .insert(loginAttempts)
        .values({
          id,
          usernameFingerprint: input.usernameFingerprint,
          sourceFingerprint: input.sourceFingerprint,
          attemptedAt: timestamp,
          succeeded: input.succeeded,
        })
        .run();
    } catch (error) {
      throw mapDatabaseError(error, "LoginAttemptRepository.record");
    }

    const row = this.db.select().from(loginAttempts).where(eq(loginAttempts.id, id)).get();
    return toLoginAttempt(row!);
  }
}
