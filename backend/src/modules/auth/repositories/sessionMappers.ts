import type { loginAttempts, sessions } from "../../../database/schema";
import type { LoginAttempt } from "../domain/loginAttempt";
import type { Session } from "../domain/session";

/**
 * Zeile-zu-Domain-Abbildung für `sessions`. Liest `session_token_hash` und
 * `csrf_token_hash` bewusst nicht in das zurückgegebene `Session`-Objekt ein
 * (siehe domain/session.ts).
 */
export function toSession(row: typeof sessions.$inferSelect): Session {
  return {
    id: row.id,
    userId: row.userId,
    createdAt: row.createdAt,
    lastSeenAt: row.lastSeenAt,
    idleExpiresAt: row.idleExpiresAt,
    absoluteExpiresAt: row.absoluteExpiresAt,
    revokedAt: row.revokedAt,
  };
}

/**
 * Zeile-zu-Domain-Abbildung für `login_attempts`.
 */
export function toLoginAttempt(row: typeof loginAttempts.$inferSelect): LoginAttempt {
  return {
    id: row.id,
    usernameFingerprint: row.usernameFingerprint,
    sourceFingerprint: row.sourceFingerprint,
    attemptedAt: row.attemptedAt,
    succeeded: row.succeeded,
  };
}
