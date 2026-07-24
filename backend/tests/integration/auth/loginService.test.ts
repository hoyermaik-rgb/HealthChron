import { describe, it, expect, afterEach } from "vitest";
import { hash as argon2Hash } from "argon2";
import { createMigratedTestDatabase } from "../helpers/testDatabase";
import { setupInitialUser } from "../../../src/modules/auth/authService";
import { login } from "../../../src/modules/auth/loginService";
import { InvalidCredentialsError, RateLimitedError } from "../../../src/modules/auth/domain/errors";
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
const RATE_LIMIT_CONFIG = {
  userMaxFailures: 5,
  userWindowMinutes: 15,
  sourceMaxAttempts: 20,
  sourceWindowMinutes: 15,
};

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
      RATE_LIMIT_CONFIG,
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
      RATE_LIMIT_CONFIG,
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
        RATE_LIMIT_CONFIG,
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
        RATE_LIMIT_CONFIG,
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
        RATE_LIMIT_CONFIG,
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
        RATE_LIMIT_CONFIG,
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
        RATE_LIMIT_CONFIG,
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
          RATE_LIMIT_CONFIG,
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
          RATE_LIMIT_CONFIG,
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
          RATE_LIMIT_CONFIG,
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
      RATE_LIMIT_CONFIG,
    );

    const row = handle.sqlite
      .prepare("SELECT password_hash as passwordHash FROM users WHERE id = ?")
      .get(user.id) as { passwordHash: string };

    expect(row.passwordHash).not.toBe(legacyHash);
    expect(passwordNeedsRehash(row.passwordHash)).toBe(false);
    expect(await verifyPassword(row.passwordHash, VALID_PASSWORD)).toBe(true);
  });

  // HC-03.5: asymmetrisches Rate Limiting (Konto: nur Fehlschläge, Quelle:
  // alle Versuche). Eigene, engere Schwellwerte statt RATE_LIMIT_CONFIG, um
  // die Grenzfälle mit wenigen Iterationen zu erreichen.
  describe("rate limiting (HC-03.5)", () => {
    const TIGHT_RATE_LIMIT_CONFIG = {
      userMaxFailures: 3,
      userWindowMinutes: 15,
      sourceMaxAttempts: 4,
      sourceWindowMinutes: 15,
    };

    it("throws RateLimitedError once userMaxFailures failed attempts for the same username are reached, even with correct credentials on the next try", async () => {
      handle = createMigratedTestDatabase();
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      for (let i = 0; i < TIGHT_RATE_LIMIT_CONFIG.userMaxFailures; i++) {
        await expect(
          login(
            handle.db,
            { username: "maik", password: "wrong password entirely", sourceIp: `10.0.0.${i}` },
            DURATIONS,
            TIGHT_RATE_LIMIT_CONFIG,
          ),
        ).rejects.toThrow(InvalidCredentialsError);
      }

      await expect(
        login(
          handle.db,
          { username: "maik", password: VALID_PASSWORD, sourceIp: "10.0.0.99" },
          DURATIONS,
          TIGHT_RATE_LIMIT_CONFIG,
        ),
      ).rejects.toThrow(RateLimitedError);
    });

    it("throws RateLimitedError once sourceMaxAttempts attempts from the same source are reached, across different usernames", async () => {
      handle = createMigratedTestDatabase();
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      const usernames = ["maik", "unknown-1", "unknown-2", "unknown-3"];
      for (let i = 0; i < TIGHT_RATE_LIMIT_CONFIG.sourceMaxAttempts; i++) {
        await expect(
          login(
            handle.db,
            { username: usernames[i]!, password: "wrong password entirely", sourceIp: "10.0.0.1" },
            DURATIONS,
            TIGHT_RATE_LIMIT_CONFIG,
          ),
        ).rejects.toThrow(InvalidCredentialsError);
      }

      await expect(
        login(
          handle.db,
          { username: "maik", password: VALID_PASSWORD, sourceIp: "10.0.0.1" },
          DURATIONS,
          TIGHT_RATE_LIMIT_CONFIG,
        ),
      ).rejects.toThrow(RateLimitedError);
    });

    it("still records a login_attempts row when a request is rejected by rate limiting", async () => {
      handle = createMigratedTestDatabase();
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      for (let i = 0; i < TIGHT_RATE_LIMIT_CONFIG.userMaxFailures; i++) {
        await expect(
          login(
            handle.db,
            { username: "maik", password: "wrong password entirely", sourceIp: `10.0.0.${i}` },
            DURATIONS,
            TIGHT_RATE_LIMIT_CONFIG,
          ),
        ).rejects.toThrow(InvalidCredentialsError);
      }

      const before = countLoginAttempts();
      await expect(
        login(
          handle.db,
          { username: "maik", password: VALID_PASSWORD, sourceIp: "10.0.0.99" },
          DURATIONS,
          TIGHT_RATE_LIMIT_CONFIG,
        ),
      ).rejects.toThrow(RateLimitedError);

      expect(countLoginAttempts()).toBe(before + 1);
      expect(lastLoginAttemptSucceeded()).toBe(false);
    });

    it("throws the identical error type and message for a rate-limited known username as for a rate-limited unknown username", async () => {
      handle = createMigratedTestDatabase();
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      for (let i = 0; i < TIGHT_RATE_LIMIT_CONFIG.userMaxFailures; i++) {
        await expect(
          login(
            handle.db,
            { username: "maik", password: "wrong password entirely", sourceIp: `10.0.0.${i}` },
            DURATIONS,
            TIGHT_RATE_LIMIT_CONFIG,
          ),
        ).rejects.toThrow(InvalidCredentialsError);
        await expect(
          login(
            handle.db,
            {
              username: "never-registered",
              password: "wrong password entirely",
              sourceIp: `10.0.1.${i}`,
            },
            DURATIONS,
            TIGHT_RATE_LIMIT_CONFIG,
          ),
        ).rejects.toThrow(InvalidCredentialsError);
      }

      let knownUsernameError: unknown;
      try {
        await login(
          handle.db,
          { username: "maik", password: VALID_PASSWORD, sourceIp: "10.0.0.99" },
          DURATIONS,
          TIGHT_RATE_LIMIT_CONFIG,
        );
      } catch (error) {
        knownUsernameError = error;
      }

      let unknownUsernameError: unknown;
      try {
        await login(
          handle.db,
          { username: "never-registered", password: VALID_PASSWORD, sourceIp: "10.0.1.99" },
          DURATIONS,
          TIGHT_RATE_LIMIT_CONFIG,
        );
      } catch (error) {
        unknownUsernameError = error;
      }

      expect(knownUsernameError).toBeInstanceOf(RateLimitedError);
      expect(unknownUsernameError).toBeInstanceOf(RateLimitedError);
      expect((knownUsernameError as Error).constructor).toBe(
        (unknownUsernameError as Error).constructor,
      );
      expect((knownUsernameError as Error).message).toBe((unknownUsernameError as Error).message);
      expect((knownUsernameError as InvalidCredentialsError).message).toBe(
        "Invalid username or password",
      );
    });

    it("sets retryAfterSeconds to the larger of the two configured window lengths, in seconds", async () => {
      handle = createMigratedTestDatabase();
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      const config = {
        userMaxFailures: 1,
        userWindowMinutes: 7,
        sourceMaxAttempts: 100,
        sourceWindowMinutes: 22,
      };

      await expect(
        login(
          handle.db,
          { username: "maik", password: "wrong password entirely", sourceIp: SOURCE_IP },
          DURATIONS,
          config,
        ),
      ).rejects.toThrow(InvalidCredentialsError);

      let error: unknown;
      try {
        await login(
          handle.db,
          { username: "maik", password: VALID_PASSWORD, sourceIp: SOURCE_IP },
          DURATIONS,
          config,
        );
      } catch (thrown) {
        error = thrown;
      }

      expect(error).toBeInstanceOf(RateLimitedError);
      expect((error as RateLimitedError).retryAfterSeconds).toBe(22 * 60);
    });

    it("a successful login in between does not reset the failure counter within the same window", async () => {
      handle = createMigratedTestDatabase();
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      await expect(
        login(
          handle.db,
          { username: "maik", password: "wrong password entirely", sourceIp: "10.0.2.1" },
          DURATIONS,
          TIGHT_RATE_LIMIT_CONFIG,
        ),
      ).rejects.toThrow(InvalidCredentialsError);
      await expect(
        login(
          handle.db,
          { username: "maik", password: "wrong password entirely", sourceIp: "10.0.2.2" },
          DURATIONS,
          TIGHT_RATE_LIMIT_CONFIG,
        ),
      ).rejects.toThrow(InvalidCredentialsError);

      await login(
        handle.db,
        { username: "maik", password: VALID_PASSWORD, sourceIp: "10.0.2.3" },
        DURATIONS,
        TIGHT_RATE_LIMIT_CONFIG,
      );

      await expect(
        login(
          handle.db,
          { username: "maik", password: "wrong password entirely", sourceIp: "10.0.2.4" },
          DURATIONS,
          TIGHT_RATE_LIMIT_CONFIG,
        ),
      ).rejects.toThrow(InvalidCredentialsError);

      await expect(
        login(
          handle.db,
          { username: "maik", password: VALID_PASSWORD, sourceIp: "10.0.2.5" },
          DURATIONS,
          TIGHT_RATE_LIMIT_CONFIG,
        ),
      ).rejects.toThrow(RateLimitedError);
    });

    it("allows login again once the failed attempts have aged out of the rate-limit window", async () => {
      handle = createMigratedTestDatabase();
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      for (let i = 0; i < TIGHT_RATE_LIMIT_CONFIG.userMaxFailures; i++) {
        await expect(
          login(
            handle.db,
            { username: "maik", password: "wrong password entirely", sourceIp: `10.0.3.${i}` },
            DURATIONS,
            TIGHT_RATE_LIMIT_CONFIG,
          ),
        ).rejects.toThrow(InvalidCredentialsError);
      }

      // Alle bisherigen login_attempts-Zeitstempel weit vor das
      // Rate-Limit-Fenster zurückversetzen, statt in Echtzeit zu warten.
      const longAgo = new Date(Date.now() - 60 * 60_000).toISOString();
      handle.sqlite.prepare("UPDATE login_attempts SET attempted_at = ?").run(longAgo);

      const result = await login(
        handle.db,
        { username: "maik", password: VALID_PASSWORD, sourceIp: "10.0.3.99" },
        DURATIONS,
        TIGHT_RATE_LIMIT_CONFIG,
      );
      expect(result.user.username).toBe("maik");
    });

    // Risiko 39 (docs/RISIKEN.md): Regressionstest gegen die Race Condition
    // zwischen Rate-Limit-Zählung und Protokollierung. Vor dem Fix
    // (domain/inFlightAttempts.ts) hätten alle 8 gleichzeitig gestarteten
    // Versuche denselben, noch nicht aktualisierten DB-Zählerstand gelesen
    // und wären an `verifyPassword` vorbeigekommen (0 statt der erwarteten 5
    // RateLimitedError). `Array.from` ruft `login()` synchron in Reihenfolge
    // auf; jeder Aufruf reserviert synchron vor seinem ersten `await`, daher
    // ist die Aufteilung zwischen den ersten drei (erlaubt) und den
    // restlichen fünf (abgelehnt) Aufrufen deterministisch.
    it("caps genuinely concurrent login attempts at userMaxFailures instead of racing past it", async () => {
      handle = createMigratedTestDatabase();
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      const CONCURRENT_CONFIG = {
        userMaxFailures: 3,
        userWindowMinutes: 15,
        sourceMaxAttempts: 100,
        sourceWindowMinutes: 15,
      };

      const attempts = Array.from({ length: 8 }, (_, i) =>
        login(
          handle!.db,
          { username: "maik", password: "wrong password entirely", sourceIp: `10.0.9.${i}` },
          DURATIONS,
          CONCURRENT_CONFIG,
        ).then(
          () => {
            throw new Error("expected login() to reject");
          },
          (error: unknown) => error,
        ),
      );

      const results = await Promise.all(attempts);

      const rateLimited = results.filter((r) => r instanceof RateLimitedError).length;
      const invalidCredentials = results.filter((r) => r instanceof InvalidCredentialsError).length;

      expect(invalidCredentials).toBe(CONCURRENT_CONFIG.userMaxFailures);
      expect(rateLimited).toBe(8 - CONCURRENT_CONFIG.userMaxFailures);
    });

    // Analog zum vorigen Test, für den quellbasierten Zähler
    // (`countRecentAttempts`, ohne `succeeded`-Filter): unterschiedliche,
    // unbekannte Anmeldenamen von derselben Quelle, damit ausschließlich
    // `sourceAttempts` die Schwelle auslöst.
    it("caps genuinely concurrent login attempts at sourceMaxAttempts instead of racing past it", async () => {
      handle = createMigratedTestDatabase();
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      const CONCURRENT_CONFIG = {
        userMaxFailures: 100,
        userWindowMinutes: 15,
        sourceMaxAttempts: 3,
        sourceWindowMinutes: 15,
      };

      const usernames = Array.from({ length: 8 }, (_, i) => `unknown-${i}`);
      const attempts = usernames.map((username) =>
        login(
          handle!.db,
          { username, password: "wrong password entirely", sourceIp: "10.0.9.50" },
          DURATIONS,
          CONCURRENT_CONFIG,
        ).then(
          () => {
            throw new Error("expected login() to reject");
          },
          (error: unknown) => error,
        ),
      );

      const results = await Promise.all(attempts);

      const rateLimited = results.filter((r) => r instanceof RateLimitedError).length;
      const invalidCredentials = results.filter((r) => r instanceof InvalidCredentialsError).length;

      expect(invalidCredentials).toBe(CONCURRENT_CONFIG.sourceMaxAttempts);
      expect(rateLimited).toBe(usernames.length - CONCURRENT_CONFIG.sourceMaxAttempts);
    });
  });
});
