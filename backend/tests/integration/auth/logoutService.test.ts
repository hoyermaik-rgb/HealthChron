import { describe, it, expect, afterEach } from "vitest";
import { createMigratedTestDatabase } from "../helpers/testDatabase";
import { logout, logoutAll } from "../../../src/modules/auth/logoutService";
import { SessionRepository } from "../../../src/modules/auth/repositories/sessionRepository";
import { users } from "../../../src/database/schema";
import { generateId } from "../../../src/services/id";
import { nowIso } from "../../../src/services/time";

const SYNTHETIC_HASH = "$argon2id$TEST_ONLY_NOT_A_REAL_HASH";

function isoPlusMinutes(base: string, minutes: number): string {
  return new Date(new Date(base).getTime() + minutes * 60_000).toISOString();
}

describe("logout / logoutAll", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  function insertUser(usernameNormalized: string): string {
    const id = generateId();
    const timestamp = nowIso();
    handle!.db
      .insert(users)
      .values({
        id,
        username: usernameNormalized,
        usernameNormalized,
        passwordHash: SYNTHETIC_HASH,
        active: true,
        createdAt: timestamp,
        updatedAt: timestamp,
        passwordChangedAt: timestamp,
      })
      .run();
    return id;
  }

  function createSession(userId: string, sessionTokenHash: string) {
    const now = nowIso();
    return new SessionRepository(handle!.db).create({
      userId,
      sessionTokenHash,
      csrfTokenHash: `csrf-${sessionTokenHash}`,
      idleExpiresAt: isoPlusMinutes(now, 30),
      absoluteExpiresAt: isoPlusMinutes(now, 720),
    });
  }

  it("logout() revokes exactly the given session, leaving another session of the same user untouched", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser("maik");
    const sessionA = createSession(userId, "hash-a");
    createSession(userId, "hash-b");

    logout(handle.db, sessionA.id);

    const repo = new SessionRepository(handle.db);
    expect(repo.findValidByTokenHash("hash-a", nowIso())).toBeUndefined();
    expect(repo.findValidByTokenHash("hash-b", nowIso())).toBeDefined();
  });

  it("logoutAll() revokes every session of the given user", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser("maik");
    createSession(userId, "hash-1");
    createSession(userId, "hash-2");

    logoutAll(handle.db, userId);

    const repo = new SessionRepository(handle.db);
    expect(repo.findValidByTokenHash("hash-1", nowIso())).toBeUndefined();
    expect(repo.findValidByTokenHash("hash-2", nowIso())).toBeUndefined();
  });

  it("logoutAll() does not revoke another user's session", () => {
    handle = createMigratedTestDatabase();
    const userA = insertUser("user-a");
    const userB = insertUser("user-b");
    createSession(userA, "hash-a");
    createSession(userB, "hash-b");

    logoutAll(handle.db, userA);

    const repo = new SessionRepository(handle.db);
    expect(repo.findValidByTokenHash("hash-a", nowIso())).toBeUndefined();
    expect(repo.findValidByTokenHash("hash-b", nowIso())).toBeDefined();
  });
});
