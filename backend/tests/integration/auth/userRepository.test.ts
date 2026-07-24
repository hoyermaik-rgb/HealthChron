import { describe, it, expect, afterEach } from "vitest";
import { createMigratedTestDatabase } from "../helpers/testDatabase";
import { UserRepository } from "../../../src/modules/auth/repositories/userRepository";
import { InvalidStateError, NotFoundError } from "../../../src/modules/auth/domain/errors";

const SYNTHETIC_HASH = "$argon2id$TEST_ONLY_NOT_A_REAL_HASH";

describe("UserRepository", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  function repo(): UserRepository {
    return new UserRepository(handle!.db);
  }

  it("reports hasAnyUser() as false on an empty database", () => {
    handle = createMigratedTestDatabase();
    expect(repo().hasAnyUser()).toBe(false);
  });

  it("creates the initial user and derives usernameNormalized", () => {
    handle = createMigratedTestDatabase();
    const created = repo().createInitialUser({
      username: "  Maik  ",
      usernameNormalized: "maik",
      passwordHash: SYNTHETIC_HASH,
    });

    expect(created.username).toBe("  Maik  ");
    expect(created.usernameNormalized).toBe("maik");
    expect(created.active).toBe(true);
    expect(created.createdAt).toBe(created.updatedAt);
    expect(created.createdAt).toBe(created.passwordChangedAt);
    expect(created.lastLoginAt).toBeNull();
    expect(created.externalIdentityId).toBeNull();
  });

  it("never returns a passwordHash field on the created user", () => {
    handle = createMigratedTestDatabase();
    const created = repo().createInitialUser({
      username: "maik",
      usernameNormalized: "maik",
      passwordHash: SYNTHETIC_HASH,
    });
    expect(created).not.toHaveProperty("passwordHash");
  });

  it("reports hasAnyUser() as true after the initial user was created", () => {
    handle = createMigratedTestDatabase();
    repo().createInitialUser({
      username: "maik",
      usernameNormalized: "maik",
      passwordHash: SYNTHETIC_HASH,
    });
    expect(repo().hasAnyUser()).toBe(true);
  });

  it("rejects creating a second initial user, even with a different username", () => {
    handle = createMigratedTestDatabase();
    repo().createInitialUser({
      username: "maik",
      usernameNormalized: "maik",
      passwordHash: SYNTHETIC_HASH,
    });

    expect(() =>
      repo().createInitialUser({
        username: "someone-else",
        usernameNormalized: "someone-else",
        passwordHash: SYNTHETIC_HASH,
      }),
    ).toThrow(InvalidStateError);

    const rowCount = handle.sqlite.prepare("SELECT count(*) as count FROM users").get() as {
      count: number;
    };
    expect(rowCount.count).toBe(1);
  });

  it("finds a user by normalized username", () => {
    handle = createMigratedTestDatabase();
    repo().createInitialUser({
      username: "Maik",
      usernameNormalized: "maik",
      passwordHash: SYNTHETIC_HASH,
    });

    expect(repo().getByUsernameNormalized("maik")?.username).toBe("Maik");
    expect(repo().getByUsernameNormalized("unknown")).toBeUndefined();
  });

  it("throws NotFoundError for an unknown id", () => {
    handle = createMigratedTestDatabase();
    expect(() => repo().getById("unknown-id")).toThrow(NotFoundError);
  });

  it("resets the password hash and passwordChangedAt, leaving username/createdAt unchanged", () => {
    handle = createMigratedTestDatabase();
    const created = repo().createInitialUser({
      username: "maik",
      usernameNormalized: "maik",
      passwordHash: SYNTHETIC_HASH,
    });

    const updated = repo().resetPassword("maik", "$argon2id$NEW_SYNTHETIC_HASH");

    expect(updated.id).toBe(created.id);
    expect(updated.username).toBe(created.username);
    expect(updated.createdAt).toBe(created.createdAt);
    // Lexikografischer Vergleich statt strikter Ungleichheit: nowIso() ist
    // millisekundengenau, create+reset können im selben Millisekunden-
    // Fenster laufen (siehe docs/fortschritt/HC-03.2.md, "Zeitstrategie").
    expect(updated.passwordChangedAt >= created.passwordChangedAt).toBe(true);
    expect(updated.updatedAt >= created.updatedAt).toBe(true);

    const row = handle.sqlite
      .prepare("SELECT password_hash as passwordHash FROM users WHERE id = ?")
      .get(created.id) as { passwordHash: string };
    expect(row.passwordHash).toBe("$argon2id$NEW_SYNTHETIC_HASH");
  });

  it("throws NotFoundError when resetting the password of an unknown username", () => {
    handle = createMigratedTestDatabase();
    expect(() => repo().resetPassword("unknown", "$argon2id$NEW_SYNTHETIC_HASH")).toThrow(
      NotFoundError,
    );
  });

  it("never includes a password hash in an error message", () => {
    handle = createMigratedTestDatabase();
    try {
      repo().resetPassword("unknown", SYNTHETIC_HASH);
      expect.unreachable("expected resetPassword to throw");
    } catch (error) {
      expect((error as Error).message).not.toContain(SYNTHETIC_HASH);
    }
  });

  // --- getCredentialsByUsernameNormalized (HC-03.4) ---

  describe("getCredentialsByUsernameNormalized", () => {
    it("returns id, passwordHash, and active for an existing user", () => {
      handle = createMigratedTestDatabase();
      const created = repo().createInitialUser({
        username: "Maik",
        usernameNormalized: "maik",
        passwordHash: SYNTHETIC_HASH,
      });

      const credentials = repo().getCredentialsByUsernameNormalized("maik");
      expect(credentials).toEqual({
        id: created.id,
        passwordHash: SYNTHETIC_HASH,
        active: true,
      });
    });

    it("returns undefined for an unknown username", () => {
      handle = createMigratedTestDatabase();
      expect(repo().getCredentialsByUsernameNormalized("unknown")).toBeUndefined();
    });
  });

  // --- updatePasswordHash (HC-03.4) ---

  describe("updatePasswordHash", () => {
    it("changes password_hash but leaves password_changed_at unchanged while updated_at moves", () => {
      handle = createMigratedTestDatabase();
      const created = repo().createInitialUser({
        username: "maik",
        usernameNormalized: "maik",
        passwordHash: SYNTHETIC_HASH,
      });

      const updated = repo().updatePasswordHash(created.id, "$argon2id$REHASHED");

      expect(updated.passwordChangedAt).toBe(created.passwordChangedAt);
      // Lexikografischer Vergleich statt strikter Ungleichheit: nowIso() ist
      // millisekundengenau, create+update können im selben Millisekunden-
      // Fenster laufen (siehe Test "resets the password hash" oben).
      expect(updated.updatedAt >= created.updatedAt).toBe(true);

      const row = handle.sqlite
        .prepare("SELECT password_hash as passwordHash FROM users WHERE id = ?")
        .get(created.id) as { passwordHash: string };
      expect(row.passwordHash).toBe("$argon2id$REHASHED");
    });

    it("throws NotFoundError for an unknown user id", () => {
      handle = createMigratedTestDatabase();
      expect(() => repo().updatePasswordHash("unknown-id", "$argon2id$REHASHED")).toThrow(
        NotFoundError,
      );
    });
  });

  // --- recordSuccessfulLogin (HC-03.4) ---

  describe("recordSuccessfulLogin", () => {
    it("sets last_login_at to a non-null ISO string and leaves other fields alone", () => {
      handle = createMigratedTestDatabase();
      const created = repo().createInitialUser({
        username: "maik",
        usernameNormalized: "maik",
        passwordHash: SYNTHETIC_HASH,
      });
      expect(created.lastLoginAt).toBeNull();

      const updated = repo().recordSuccessfulLogin(created.id);

      expect(updated.lastLoginAt).not.toBeNull();
      expect(typeof updated.lastLoginAt).toBe("string");
      expect(updated.username).toBe(created.username);
      expect(updated.usernameNormalized).toBe(created.usernameNormalized);
      expect(updated.createdAt).toBe(created.createdAt);
      expect(updated.passwordChangedAt).toBe(created.passwordChangedAt);
    });

    it("throws NotFoundError for an unknown user id", () => {
      handle = createMigratedTestDatabase();
      expect(() => repo().recordSuccessfulLogin("unknown-id")).toThrow(NotFoundError);
    });
  });
});
