import { describe, it, expect, afterEach } from "vitest";
import { hash as argon2Hash } from "argon2";
import { createMigratedTestDatabase } from "../helpers/testDatabase";
import { setupInitialUser } from "../../../src/modules/auth/authService";
import { login } from "../../../src/modules/auth/loginService";
import { InvalidCredentialsError } from "../../../src/modules/auth/domain/errors";
import {
  ARGON2_OPTIONS,
  passwordNeedsRehash,
  verifyPassword,
} from "../../../src/modules/auth/domain/passwordHash";
import { hashSessionToken } from "../../../src/modules/auth/domain/sessionToken";
import { hashCsrfToken } from "../../../src/modules/auth/domain/csrfToken";

const VALID_PASSWORD = "correct horse battery staple";
const SOURCE_IP = "127.0.0.1";
const DURATIONS = { idleMinutes: 30, absoluteHours: 12 };

describe("login", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  function countLoginAttempts(): number {
    return (
      handle!.sqlite.prepare("SELECT count(*) as count FROM login_attempts").get() as {
        count: number;
      }
    ).count;
  }

  function lastLoginAttemptSucceeded(): boolean {
    const row = handle!.sqlite
      .prepare("SELECT succeeded FROM login_attempts ORDER BY attempted_at DESC LIMIT 1")
      .get() as { succeeded: number };
    return Boolean(row.succeeded);
  }

  it("returns user, sessionToken, csrfToken and persists a matching session row on success", async () => {
    handle = createMigratedTestDatabase();
    const user = await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const result = await login(
      handle.db,
      { username: "maik", password: VALID_PASSWORD, sourceIp: SOURCE_IP },
      DURATIONS,
    );

    expect(result.user.id).toBe(user.id);
    expect(result.user.username).toBe(user.username);
    expect(result.sessionToken.length).toBeGreaterThan(0);
    expect(result.csrfToken.length).toBeGreaterThan(0);

    const row = handle.sqlite
      .prepare(
        "SELECT session_token_hash as sessionTokenHash, csrf_token_hash as csrfTokenHash FROM sessions WHERE user_id = ?",
      )
      .get(user.id) as { sessionTokenHash: string; csrfTokenHash: string };

    expect(row.sessionTokenHash).toBe(hashSessionToken(result.sessionToken));
    expect(row.csrfTokenHash).toBe(hashCsrfToken(result.csrfToken));
  });

  // Regressionstest: Das Sicherheitsreview vor dem Release fand, dass
  // `login()` den berechneten Idle-Ablauf ursprünglich nicht auf den
  // absoluten Ablauf deckelte (im Unterschied zu sessionCheckMiddleware.ts).
  // Bei idleMinutes*60 > absoluteHours*3600 hätte das die DB-CHECK-Constraint
  // `sessions_idle_not_after_absolute` verletzt und einen ansonsten
  // erfolgreichen Login mit einem 500er scheitern lassen (siehe
  // domain/sessionExpiry.ts#capIdleExpiry).
  it("caps idleExpiresAt at absoluteExpiresAt when idleMinutes would exceed absoluteHours", async () => {
    handle = createMigratedTestDatabase();
    const user = await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    await login(
      handle.db,
      { username: "maik", password: VALID_PASSWORD, sourceIp: SOURCE_IP },
      { idleMinutes: 800, absoluteHours: 12 },
    );

    const row = handle.sqlite
      .prepare(
        "SELECT idle_expires_at as idleExpiresAt, absolute_expires_at as absoluteExpiresAt FROM sessions WHERE user_id = ?",
      )
      .get(user.id) as { idleExpiresAt: string; absoluteExpiresAt: string };

    expect(row.idleExpiresAt).toBe(row.absoluteExpiresAt);
  });

  it("throws InvalidCredentialsError for a wrong password", async () => {
    handle = createMigratedTestDatabase();
    await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    await expect(
      login(
        handle.db,
        { username: "maik", password: "wrong password entirely", sourceIp: SOURCE_IP },
        DURATIONS,
      ),
    ).rejects.toThrow(InvalidCredentialsError);
  });

  it("throws the identical InvalidCredentialsError for an unknown username as for a wrong password", async () => {
    handle = createMigratedTestDatabase();
    await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    let unknownUsernameError: unknown;
    try {
      await login(
        handle.db,
        { username: "unknown-user", password: VALID_PASSWORD, sourceIp: SOURCE_IP },
        DURATIONS,
      );
    } catch (error) {
      unknownUsernameError = error;
    }

    let wrongPasswordError: unknown;
    try {
      await login(
        handle.db,
        { username: "maik", password: "wrong password entirely", sourceIp: SOURCE_IP },
        DURATIONS,
      );
    } catch (error) {
      wrongPasswordError = error;
    }

    expect(unknownUsernameError).toBeInstanceOf(InvalidCredentialsError);
    expect(wrongPasswordError).toBeInstanceOf(InvalidCredentialsError);
    expect((unknownUsernameError as Error).constructor).toBe(
      (wrongPasswordError as Error).constructor,
    );
    expect((unknownUsernameError as Error).message).toBe((wrongPasswordError as Error).message);
  });

  it("throws InvalidCredentialsError for a deactivated user, even with the correct password", async () => {
    handle = createMigratedTestDatabase();
    const user = await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });
    handle.sqlite.prepare("UPDATE users SET active = 0 WHERE id = ?").run(user.id);

    await expect(
      login(
        handle.db,
        { username: "maik", password: VALID_PASSWORD, sourceIp: SOURCE_IP },
        DURATIONS,
      ),
    ).rejects.toThrow(InvalidCredentialsError);
  });

  describe("login_attempts logging", () => {
    it("records exactly one succeeded row on a successful login", async () => {
      handle = createMigratedTestDatabase();
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      const before = countLoginAttempts();
      await login(
        handle.db,
        { username: "maik", password: VALID_PASSWORD, sourceIp: SOURCE_IP },
        DURATIONS,
      );

      expect(countLoginAttempts()).toBe(before + 1);
      expect(lastLoginAttemptSucceeded()).toBe(true);
    });

    it("records exactly one failed row on a wrong password", async () => {
      handle = createMigratedTestDatabase();
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      const before = countLoginAttempts();
      await expect(
        login(
          handle.db,
          { username: "maik", password: "wrong password entirely", sourceIp: SOURCE_IP },
          DURATIONS,
        ),
      ).rejects.toThrow(InvalidCredentialsError);

      expect(countLoginAttempts()).toBe(before + 1);
      expect(lastLoginAttemptSucceeded()).toBe(false);
    });

    it("records exactly one failed row on an unknown username", async () => {
      handle = createMigratedTestDatabase();
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      const before = countLoginAttempts();
      await expect(
        login(
          handle.db,
          { username: "unknown-user", password: VALID_PASSWORD, sourceIp: SOURCE_IP },
          DURATIONS,
        ),
      ).rejects.toThrow(InvalidCredentialsError);

      expect(countLoginAttempts()).toBe(before + 1);
      expect(lastLoginAttemptSucceeded()).toBe(false);
    });

    it("records exactly one failed row on a deactivated user with the correct password", async () => {
      handle = createMigratedTestDatabase();
      const user = await setupInitialUser(handle.db, {
        username: "maik",
        password: VALID_PASSWORD,
      });
      handle.sqlite.prepare("UPDATE users SET active = 0 WHERE id = ?").run(user.id);

      const before = countLoginAttempts();
      await expect(
        login(
          handle.db,
          { username: "maik", password: VALID_PASSWORD, sourceIp: SOURCE_IP },
          DURATIONS,
        ),
      ).rejects.toThrow(InvalidCredentialsError);

      expect(countLoginAttempts()).toBe(before + 1);
      expect(lastLoginAttemptSucceeded()).toBe(false);
    });
  });

  // Argon2id-Hashing ist absichtlich langsam (siehe passwordHash.ts):
  // Dieser Test führt mehrere Hash-/Verify-Aufrufe aus (Setup, Legacy-Hash,
  // Login-Verify, Rehash) und braucht dadurch spürbar länger als die
  // übrigen Tests in dieser Datei. Erwartetes, akzeptiertes Verhalten,
  // keine reduzierten Kostenparameter zur Beschleunigung.
  it("rehashes the password on successful login when the stored hash uses weaker Argon2id parameters", async () => {
    handle = createMigratedTestDatabase();
    const user = await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const legacyHash = await argon2Hash(VALID_PASSWORD, {
      ...ARGON2_OPTIONS,
      timeCost: 1,
      memoryCost: 1024,
    });
    handle.sqlite
      .prepare("UPDATE users SET password_hash = ? WHERE id = ?")
      .run(legacyHash, user.id);
    expect(passwordNeedsRehash(legacyHash)).toBe(true);

    await login(
      handle.db,
      { username: "maik", password: VALID_PASSWORD, sourceIp: SOURCE_IP },
      DURATIONS,
    );

    const row = handle.sqlite
      .prepare("SELECT password_hash as passwordHash FROM users WHERE id = ?")
      .get(user.id) as { passwordHash: string };

    expect(row.passwordHash).not.toBe(legacyHash);
    expect(passwordNeedsRehash(row.passwordHash)).toBe(false);
    expect(await verifyPassword(row.passwordHash, VALID_PASSWORD)).toBe(true);
  });
});
