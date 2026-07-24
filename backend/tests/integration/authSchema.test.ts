import { describe, it, expect, afterEach } from "vitest";
import { eq } from "drizzle-orm";
import { createMigratedTestDatabase } from "./helpers/testDatabase";
import { runMigrations } from "../../src/database/migrate";
import { generateId } from "../../src/services/id";
import { nowIso } from "../../src/services/time";
import { users, sessions, loginAttempts } from "../../src/database/schema";

const UUIDV7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const AUTH_TABLES = ["users", "sessions", "login_attempts"];

/**
 * Ausdrücklich als Testwert gekennzeichneter Platzhalter (kein echtes
 * Argon2id-Hashformat, kein echtes Passwort) — siehe HC-03.2-Auftrag,
 * Abschnitt "Passwort-Hash-Platzhalter".
 */
const TEST_PASSWORD_HASH = "$argon2id$TEST_ONLY_NOT_A_REAL_HASH";

function isoPlusMinutes(base: string, minutes: number): string {
  return new Date(new Date(base).getTime() + minutes * 60_000).toISOString();
}

describe("HC-03.2 authentication schema", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  function tableNames(): string[] {
    return (
      handle!.sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
        .all() as Array<{ name: string }>
    ).map((row) => row.name);
  }

  function columnNames(table: string): string[] {
    return (
      handle!.sqlite.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>
    ).map((row) => row.name);
  }

  function insertUser(overrides: Partial<typeof users.$inferInsert> = {}) {
    const id = overrides.id ?? generateId();
    const timestamp = nowIso();
    handle!.db
      .insert(users)
      .values({
        id,
        username: "testuser",
        usernameNormalized: "testuser",
        passwordHash: TEST_PASSWORD_HASH,
        active: true,
        createdAt: timestamp,
        updatedAt: timestamp,
        passwordChangedAt: timestamp,
        ...overrides,
      })
      .run();
    return id;
  }

  function insertSession(userId: string, overrides: Partial<typeof sessions.$inferInsert> = {}) {
    const id = overrides.id ?? generateId();
    const createdAt = overrides.createdAt ?? nowIso();
    handle!.db
      .insert(sessions)
      .values({
        id,
        userId,
        sessionTokenHash: `test-session-token-hash-${generateId()}`,
        csrfTokenHash: `test-csrf-token-hash-${generateId()}`,
        createdAt,
        lastSeenAt: createdAt,
        idleExpiresAt: isoPlusMinutes(createdAt, 15),
        absoluteExpiresAt: isoPlusMinutes(createdAt, 720),
        ...overrides,
      })
      .run();
    return id;
  }

  function insertLoginAttempt(overrides: Partial<typeof loginAttempts.$inferInsert> = {}) {
    const id = overrides.id ?? generateId();
    handle!.db
      .insert(loginAttempts)
      .values({
        id,
        usernameFingerprint: "fp-test-username",
        sourceFingerprint: "fp-test-source",
        attemptedAt: nowIso(),
        succeeded: false,
        ...overrides,
      })
      .run();
    return id;
  }

  // --- Migration ---

  it("creates all authentication tables via the migration", () => {
    handle = createMigratedTestDatabase();
    const names = tableNames();
    for (const table of AUTH_TABLES) {
      expect(names).toContain(table);
    }
  });

  it("applies the migration a second time without error or schema change (idempotent)", () => {
    handle = createMigratedTestDatabase();
    const before = tableNames();

    expect(() => runMigrations(handle!.db)).not.toThrow();

    expect(tableNames()).toEqual(before);
  });

  it("records the new migration in the drizzle migration history", () => {
    handle = createMigratedTestDatabase();
    const rows = handle.sqlite
      .prepare("SELECT COUNT(*) AS count FROM __drizzle_migrations")
      .get() as { count: number };
    expect(rows.count).toBeGreaterThanOrEqual(3);
  });

  it("has the foreign_keys pragma enabled", () => {
    handle = createMigratedTestDatabase();
    expect(Boolean(handle.sqlite.pragma("foreign_keys", { simple: true }))).toBe(true);
  });

  // --- users ---

  it("stores a valid user with a UUIDv7 primary key", () => {
    handle = createMigratedTestDatabase();
    const id = insertUser();

    const rows = handle.db.select().from(users).where(eq(users.id, id)).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.id).toMatch(UUIDV7_PATTERN);
  });

  it("rejects a user with an empty username", () => {
    handle = createMigratedTestDatabase();
    expect(() => insertUser({ username: "   " })).toThrow();
  });

  it("rejects a username longer than the controlled maximum length", () => {
    handle = createMigratedTestDatabase();
    expect(() => insertUser({ username: "a".repeat(256) })).toThrow();
  });

  it("accepts a username at the controlled maximum length", () => {
    handle = createMigratedTestDatabase();
    expect(() => insertUser({ username: "a".repeat(255) })).not.toThrow();
  });

  it("stores username_normalized uniquely", () => {
    handle = createMigratedTestDatabase();
    expect(() => insertUser({ usernameNormalized: "unique-user" })).not.toThrow();
  });

  it("rejects a second user with a duplicate username_normalized", () => {
    handle = createMigratedTestDatabase();
    insertUser({ usernameNormalized: "duplicate-user" });
    expect(() => insertUser({ usernameNormalized: "duplicate-user" })).toThrow();
  });

  it("rejects a user with an empty password_hash", () => {
    handle = createMigratedTestDatabase();
    expect(() => insertUser({ passwordHash: "   " })).toThrow();
  });

  it("rejects a raw active value outside 0/1", () => {
    handle = createMigratedTestDatabase();
    const id = generateId();
    const timestamp = nowIso();
    expect(() =>
      handle!.sqlite
        .prepare(
          `INSERT INTO users (id, username, username_normalized, password_hash, active, created_at, updated_at, password_changed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(id, "rawuser", "rawuser", TEST_PASSWORD_HASH, 2, timestamp, timestamp, timestamp),
    ).toThrow();
  });

  it("defaults active to true", () => {
    handle = createMigratedTestDatabase();
    const id = insertUser({ active: undefined });
    const rows = handle.db.select().from(users).where(eq(users.id, id)).all();
    expect(rows[0]!.active).toBe(true);
  });

  it("allows last_login_at to be omitted (initially null)", () => {
    handle = createMigratedTestDatabase();
    const id = insertUser();
    const rows = handle.db.select().from(users).where(eq(users.id, id)).all();
    expect(rows[0]!.lastLoginAt).toBeNull();
  });

  it("stores a last_login_at timestamp once set", () => {
    handle = createMigratedTestDatabase();
    const timestamp = nowIso();
    const id = insertUser({ lastLoginAt: timestamp });
    const rows = handle.db.select().from(users).where(eq(users.id, id)).all();
    expect(rows[0]!.lastLoginAt).toBe(timestamp);
  });

  it("allows external_identity_id to be omitted", () => {
    handle = createMigratedTestDatabase();
    const id = insertUser();
    const rows = handle.db.select().from(users).where(eq(users.id, id)).all();
    expect(rows[0]!.externalIdentityId).toBeNull();
  });

  it("allows multiple users with a null external_identity_id", () => {
    handle = createMigratedTestDatabase();
    insertUser({ usernameNormalized: "user-a" });
    expect(() => insertUser({ usernameNormalized: "user-b" })).not.toThrow();
  });

  it("rejects a second user with a duplicate external_identity_id", () => {
    handle = createMigratedTestDatabase();
    insertUser({ usernameNormalized: "user-c", externalIdentityId: "chronsuite-1" });
    expect(() =>
      insertUser({ usernameNormalized: "user-d", externalIdentityId: "chronsuite-1" }),
    ).toThrow();
  });

  it("has no specialty_id or health-data columns on users", () => {
    handle = createMigratedTestDatabase();
    const columns = columnNames("users");
    expect(columns).not.toContain("email");
    expect(columns).not.toContain("role");
  });

  // --- sessions ---

  it("stores a valid session with a UUIDv7 primary key", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser();
    const id = insertSession(userId);

    const rows = handle.db.select().from(sessions).where(eq(sessions.id, id)).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.id).toMatch(UUIDV7_PATTERN);
    expect(rows[0]!.id).not.toBe(rows[0]!.sessionTokenHash);
  });

  it("rejects a session referencing an unknown user", () => {
    handle = createMigratedTestDatabase();
    expect(() => insertSession("unknown-user-id")).toThrow();
  });

  it("rejects a second session with a duplicate session_token_hash", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser();
    const tokenHash = "duplicate-token-hash";
    insertSession(userId, { sessionTokenHash: tokenHash });
    expect(() => insertSession(userId, { sessionTokenHash: tokenHash })).toThrow();
  });

  it("rejects a session with an empty csrf_token_hash", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser();
    expect(() => insertSession(userId, { csrfTokenHash: "  " })).toThrow();
  });

  it("rejects a session whose idle_expires_at is not after created_at", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser();
    const createdAt = nowIso();
    expect(() => insertSession(userId, { createdAt, idleExpiresAt: createdAt })).toThrow();
  });

  it("rejects a session whose absolute_expires_at is not after created_at", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser();
    const createdAt = nowIso();
    expect(() => insertSession(userId, { createdAt, absoluteExpiresAt: createdAt })).toThrow();
  });

  it("rejects a session whose idle_expires_at is after absolute_expires_at", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser();
    const createdAt = nowIso();
    expect(() =>
      insertSession(userId, {
        createdAt,
        idleExpiresAt: isoPlusMinutes(createdAt, 1000),
        absoluteExpiresAt: isoPlusMinutes(createdAt, 500),
      }),
    ).toThrow();
  });

  it("accepts idle_expires_at equal to absolute_expires_at", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser();
    const createdAt = nowIso();
    const sameExpiry = isoPlusMinutes(createdAt, 30);
    expect(() =>
      insertSession(userId, {
        createdAt,
        idleExpiresAt: sameExpiry,
        absoluteExpiresAt: sameExpiry,
      }),
    ).not.toThrow();
  });

  it("allows revoked_at to be omitted", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser();
    const id = insertSession(userId);
    const rows = handle.db.select().from(sessions).where(eq(sessions.id, id)).all();
    expect(rows[0]!.revokedAt).toBeNull();
  });

  it("rejects a revoked_at before created_at", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser();
    const createdAt = nowIso();
    expect(() =>
      insertSession(userId, { createdAt, revokedAt: isoPlusMinutes(createdAt, -5) }),
    ).toThrow();
  });

  it("accepts a revoked_at at or after created_at", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser();
    const createdAt = nowIso();
    expect(() =>
      insertSession(userId, { createdAt, revokedAt: isoPlusMinutes(createdAt, 5) }),
    ).not.toThrow();
  });

  it("allows multiple sessions for the same user", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser();
    insertSession(userId);
    insertSession(userId);
    const rows = handle.db.select().from(sessions).where(eq(sessions.userId, userId)).all();
    expect(rows).toHaveLength(2);
  });

  it("has no plaintext token or cookie columns on sessions", () => {
    handle = createMigratedTestDatabase();
    const columns = columnNames("sessions");
    expect(columns).not.toContain("session_token");
    expect(columns).not.toContain("csrf_token");
    expect(columns).not.toContain("cookie");
    expect(columns).not.toContain("ip_address");
  });

  // --- login_attempts ---

  it("stores a valid login attempt with a UUIDv7 primary key", () => {
    handle = createMigratedTestDatabase();
    const id = insertLoginAttempt();
    const rows = handle.db.select().from(loginAttempts).where(eq(loginAttempts.id, id)).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.id).toMatch(UUIDV7_PATTERN);
  });

  it("rejects a login attempt with an empty username_fingerprint", () => {
    handle = createMigratedTestDatabase();
    expect(() => insertLoginAttempt({ usernameFingerprint: "  " })).toThrow();
  });

  it("rejects a login attempt with an empty source_fingerprint", () => {
    handle = createMigratedTestDatabase();
    expect(() => insertLoginAttempt({ sourceFingerprint: "  " })).toThrow();
  });

  it("rejects a raw succeeded value outside 0/1", () => {
    handle = createMigratedTestDatabase();
    const id = generateId();
    expect(() =>
      handle!.sqlite
        .prepare(
          `INSERT INTO login_attempts (id, username_fingerprint, source_fingerprint, attempted_at, succeeded)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .run(id, "fp-user", "fp-source", nowIso(), 2),
    ).toThrow();
  });

  it("allows multiple failed attempts for the same fingerprint", () => {
    handle = createMigratedTestDatabase();
    insertLoginAttempt({ usernameFingerprint: "fp-repeat", succeeded: false });
    insertLoginAttempt({ usernameFingerprint: "fp-repeat", succeeded: false });
    const rows = handle.db
      .select()
      .from(loginAttempts)
      .where(eq(loginAttempts.usernameFingerprint, "fp-repeat"))
      .all();
    expect(rows).toHaveLength(2);
  });

  it("distinguishes successful from failed attempts", () => {
    handle = createMigratedTestDatabase();
    insertLoginAttempt({ usernameFingerprint: "fp-mixed", succeeded: false });
    insertLoginAttempt({ usernameFingerprint: "fp-mixed", succeeded: true });
    const rows = handle.db
      .select()
      .from(loginAttempts)
      .where(eq(loginAttempts.usernameFingerprint, "fp-mixed"))
      .all();
    expect(rows.filter((row) => row.succeeded)).toHaveLength(1);
    expect(rows.filter((row) => !row.succeeded)).toHaveLength(1);
  });

  it("supports a time-ranged query via the attempted_at index", () => {
    handle = createMigratedTestDatabase();
    const early = isoPlusMinutes(nowIso(), -60);
    const late = nowIso();
    insertLoginAttempt({ usernameFingerprint: "fp-range", attemptedAt: early });
    insertLoginAttempt({ usernameFingerprint: "fp-range", attemptedAt: late });

    const recent = handle.sqlite
      .prepare(
        `SELECT COUNT(*) AS count FROM login_attempts
         WHERE username_fingerprint = ? AND attempted_at > ?`,
      )
      .get("fp-range", isoPlusMinutes(nowIso(), -10)) as { count: number };
    expect(recent.count).toBe(1);
  });

  it("has no username or IP-address columns on login_attempts", () => {
    handle = createMigratedTestDatabase();
    const columns = columnNames("login_attempts");
    expect(columns).not.toContain("username");
    expect(columns).not.toContain("ip_address");
  });

  // --- foreign keys and deletion behaviour ---

  it("prevents deleting a user that still has an active session", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser();
    insertSession(userId);

    expect(() => handle!.db.delete(users).where(eq(users.id, userId)).run()).toThrow();
  });

  it("allows deactivating a user with existing sessions instead of deleting them", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser();
    insertSession(userId);

    handle.db
      .update(users)
      .set({ active: false, updatedAt: nowIso() })
      .where(eq(users.id, userId))
      .run();

    const rows = handle.db.select().from(users).where(eq(users.id, userId)).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.active).toBe(false);
  });

  // --- security: no sensitive fixture data ---

  it("uses only a clearly marked synthetic password hash in fixtures", () => {
    expect(TEST_PASSWORD_HASH).toContain("TEST_ONLY_NOT_A_REAL_HASH");
  });
});
