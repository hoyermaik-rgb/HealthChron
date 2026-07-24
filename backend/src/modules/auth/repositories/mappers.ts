import type { users } from "../../../database/schema";
import type { User } from "../domain/user";

/**
 * Zeile-zu-Domain-Abbildung für `users`. Liest `password_hash` bewusst
 * nicht in das zurückgegebene `User`-Objekt ein (siehe domain/user.ts).
 */
export function toUser(row: typeof users.$inferSelect): User {
  return {
    id: row.id,
    username: row.username,
    usernameNormalized: row.usernameNormalized,
    active: row.active,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    passwordChangedAt: row.passwordChangedAt,
    lastLoginAt: row.lastLoginAt,
    externalIdentityId: row.externalIdentityId,
  };
}
