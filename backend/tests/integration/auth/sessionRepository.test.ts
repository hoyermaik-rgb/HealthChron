import { describe, it, expect, afterEach } from "vitest";
import { createMigratedTestDatabase } from "../helpers/testDatabase";
import { SessionRepository } from "../../../src/modules/auth/repositories/sessionRepository";
import { users } from "../../../src/database/schema";
import { generateId } from "../../../src/services/id";
import { nowIso } from "../../../src/services/time";

const SYNTHETIC_HASH = "$argon2id$TEST_ONLY_NOT_A_REAL_HASH";

function isoPlusMinutes(base: string, minutes: number): string {
  return new Date(new Date(base).getTime() + minutes * 60_000).toISOString();
}

describe("SessionRepository", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  function repo(): SessionRepository {
    return new SessionRepository(handle!.db);
  }

  // Direktes Insert statt UserRepository.createInitialUser(): Diese Methode
  // erzwingt die Einzelnutzerregel (siehe userRepository.test.ts), einige
  // Tests hier brauchen aber bewusst zwei Benutzer, um die Abgrenzung
  // zwischen Sitzungen verschiedener Benutzer zu prüfen.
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

  function createValidSession(userId: string, sessionTokenHash: string) {
    const now = nowIso();
    return repo().create({
      userId,
      sessionTokenHash,
      csrfTokenHash: `csrf-${sessionTokenHash}`,
      idleExpiresAt: isoPlusMinutes(now, 30),
      absoluteExpiresAt: isoPlusMinutes(now, 720),
    });
  }

  it("create() returns a Session with no sessionTokenHash or csrfTokenHash property", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser("maik");
    const session = createValidSession(userId, "hash-no-leak");
    expect(session).not.toHaveProperty("sessionTokenHash");
    expect(session).not.toHaveProperty("csrfTokenHash");
  });

  it("findValidByTokenHash finds a fresh, valid session", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser("maik");
    const created = createValidSession(userId, "hash-valid");

    const found = repo().findValidByTokenHash("hash-valid", nowIso());
    expect(found?.session.id).toBe(created.id);
    expect(found?.userId).toBe(userId);
    expect(found?.userActive).toBe(true);
  });

  it("findValidByTokenHash returns undefined for a wrong token hash", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser("maik");
    createValidSession(userId, "hash-real");

    expect(repo().findValidByTokenHash("hash-wrong", nowIso())).toBeUndefined();
  });

  it("findValidByTokenHash returns undefined once the idle expiry has passed", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser("maik");
    const created = createValidSession(userId, "hash-idle-expired");

    // idle_expires_at bleibt > created_at (DB-CHECK-Constraint), liegt aber
    // vor dem "now", das anschließend an findValidByTokenHash übergeben
    // wird — das Token ist zu diesem Prüfzeitpunkt bereits abgelaufen.
    const pastIdle = isoPlusMinutes(created.createdAt, 1);
    handle.sqlite
      .prepare("UPDATE sessions SET idle_expires_at = ? WHERE id = ?")
      .run(pastIdle, created.id);

    const checkNow = isoPlusMinutes(created.createdAt, 2);
    expect(repo().findValidByTokenHash("hash-idle-expired", checkNow)).toBeUndefined();
  });

  it("findValidByTokenHash returns undefined once the absolute expiry has passed", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser("maik");
    const created = createValidSession(userId, "hash-absolute-expired");

    const pastBoundary = isoPlusMinutes(created.createdAt, 1);
    handle.sqlite
      .prepare("UPDATE sessions SET idle_expires_at = ?, absolute_expires_at = ? WHERE id = ?")
      .run(pastBoundary, pastBoundary, created.id);

    const checkNow = isoPlusMinutes(created.createdAt, 2);
    expect(repo().findValidByTokenHash("hash-absolute-expired", checkNow)).toBeUndefined();
  });

  it("findValidByTokenHash returns undefined for a revoked session", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser("maik");
    const created = createValidSession(userId, "hash-revoked");

    repo().revoke(created.id);

    expect(repo().findValidByTokenHash("hash-revoked", nowIso())).toBeUndefined();
  });

  it("findValidByTokenHash returns undefined once the owning user is deactivated", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser("maik");
    createValidSession(userId, "hash-inactive-user");

    handle.sqlite.prepare("UPDATE users SET active = 0 WHERE id = ?").run(userId);

    expect(repo().findValidByTokenHash("hash-inactive-user", nowIso())).toBeUndefined();
  });

  it("touch() updates last_seen_at and idle_expires_at", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser("maik");
    const created = createValidSession(userId, "hash-touch");

    const newLastSeen = isoPlusMinutes(created.createdAt, 5);
    const newIdle = isoPlusMinutes(created.createdAt, 35);
    repo().touch(created.id, newLastSeen, newIdle);

    const row = handle.sqlite
      .prepare(
        "SELECT last_seen_at as lastSeenAt, idle_expires_at as idleExpiresAt FROM sessions WHERE id = ?",
      )
      .get(created.id) as { lastSeenAt: string; idleExpiresAt: string };
    expect(row.lastSeenAt).toBe(newLastSeen);
    expect(row.idleExpiresAt).toBe(newIdle);
  });

  it("revoke() is idempotent", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser("maik");
    const created = createValidSession(userId, "hash-idempotent");

    expect(() => {
      repo().revoke(created.id);
      repo().revoke(created.id);
    }).not.toThrow();

    expect(repo().findValidByTokenHash("hash-idempotent", nowIso())).toBeUndefined();
  });

  it("revokeAllForUser() revokes every session of one user but leaves another user's session untouched", () => {
    handle = createMigratedTestDatabase();
    const userA = insertUser("user-a");
    const userB = insertUser("user-b");
    createValidSession(userA, "a1");
    createValidSession(userA, "a2");
    createValidSession(userB, "b1");

    repo().revokeAllForUser(userA);

    expect(repo().findValidByTokenHash("a1", nowIso())).toBeUndefined();
    expect(repo().findValidByTokenHash("a2", nowIso())).toBeUndefined();
    expect(repo().findValidByTokenHash("b1", nowIso())).toBeDefined();
  });

  describe("getCsrfTokenHash", () => {
    it("returns the stored csrfTokenHash for an existing session", () => {
      handle = createMigratedTestDatabase();
      const userId = insertUser("maik");
      const created = createValidSession(userId, "hash-csrf");

      expect(repo().getCsrfTokenHash(created.id)).toBe("csrf-hash-csrf");
    });

    it("returns undefined for a non-existent session id", () => {
      handle = createMigratedTestDatabase();
      expect(repo().getCsrfTokenHash("non-existent-id")).toBeUndefined();
    });
  });

  describe("deleteRevokedOrExpiredBefore", () => {
    it("deletes a session revoked before the cutoff and returns the deleted count", () => {
      handle = createMigratedTestDatabase();
      const userId = insertUser("maik");
      const created = createValidSession(userId, "hash-old-revoked");
      // created_at auf denselben lange zurückliegenden Zeitpunkt setzen wie
      // revoked_at, damit die CHECK-Constraint `sessions_revoked_not_before_created`
      // (revoked_at >= created_at) erfüllt bleibt.
      const longAgoCreated = isoPlusMinutes(nowIso(), -180);
      const longAgoRevoked = isoPlusMinutes(nowIso(), -120);
      handle.sqlite
        .prepare(
          "UPDATE sessions SET created_at = ?, last_seen_at = ?, revoked_at = ? WHERE id = ?",
        )
        .run(longAgoCreated, longAgoCreated, longAgoRevoked, created.id);

      const cutoffIso = isoPlusMinutes(nowIso(), -60);
      expect(repo().deleteRevokedOrExpiredBefore(cutoffIso)).toBe(1);
      const remaining = handle.sqlite.prepare("SELECT count(*) as count FROM sessions").get() as {
        count: number;
      };
      expect(remaining.count).toBe(0);
    });

    it("deletes a session whose absolute expiry is before the cutoff, even if never revoked", () => {
      handle = createMigratedTestDatabase();
      const userId = insertUser("maik");
      const created = createValidSession(userId, "hash-long-expired");
      // created_at ebenfalls weit zurückversetzen, damit idle/absolute-Ablauf
      // weiterhin echt NACH created_at liegt (CHECK-Constraints).
      const longAgoCreated = isoPlusMinutes(nowIso(), -180);
      const longAgoExpiry = isoPlusMinutes(nowIso(), -120);
      handle.sqlite
        .prepare(
          "UPDATE sessions SET created_at = ?, last_seen_at = ?, idle_expires_at = ?, absolute_expires_at = ? WHERE id = ?",
        )
        .run(longAgoCreated, longAgoCreated, longAgoExpiry, longAgoExpiry, created.id);

      const cutoffIso = isoPlusMinutes(nowIso(), -60);
      expect(repo().deleteRevokedOrExpiredBefore(cutoffIso)).toBe(1);
    });

    it("does not delete an active, non-expired, non-revoked session", () => {
      handle = createMigratedTestDatabase();
      const userId = insertUser("maik");
      createValidSession(userId, "hash-active");

      const cutoffIso = isoPlusMinutes(nowIso(), -60);
      expect(repo().deleteRevokedOrExpiredBefore(cutoffIso)).toBe(0);
    });

    it("does not delete a session revoked more recently than the cutoff", () => {
      handle = createMigratedTestDatabase();
      const userId = insertUser("maik");
      const created = createValidSession(userId, "hash-recently-revoked");
      repo().revoke(created.id);

      const cutoffIso = isoPlusMinutes(nowIso(), -60);
      expect(repo().deleteRevokedOrExpiredBefore(cutoffIso)).toBe(0);
    });
  });
});
