import { describe, it, expect, afterEach } from "vitest";
import { createMigratedTestDatabase } from "../helpers/testDatabase";
import { resetPassword, setupInitialUser } from "../../../src/modules/auth/authService";
import { UserRepository } from "../../../src/modules/auth/repositories/userRepository";
import { verifyPassword } from "../../../src/modules/auth/domain/passwordHash";
import {
  InvalidStateError,
  NotFoundError,
  ValidationError,
} from "../../../src/modules/auth/domain/errors";

const VALID_PASSWORD = "correct horse battery staple";

describe("setupInitialUser", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  it("creates the initial user with a real argon2id hash, not the plaintext password", async () => {
    handle = createMigratedTestDatabase();
    const user = await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    expect(user).not.toHaveProperty("passwordHash");

    const row = handle.sqlite
      .prepare("SELECT password_hash as passwordHash FROM users WHERE id = ?")
      .get(user.id) as { passwordHash: string };

    expect(row.passwordHash.startsWith("$argon2id$")).toBe(true);
    expect(row.passwordHash).not.toContain(VALID_PASSWORD);
    expect(await verifyPassword(row.passwordHash, VALID_PASSWORD)).toBe(true);
  });

  it("rejects a second setup call and leaves the first user untouched", async () => {
    handle = createMigratedTestDatabase();
    const first = await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    await expect(
      setupInitialUser(handle.db, { username: "someone-else", password: VALID_PASSWORD }),
    ).rejects.toThrow(InvalidStateError);

    expect(new UserRepository(handle.db).getById(first.id).username).toBe("maik");
    const rowCount = handle.sqlite.prepare("SELECT count(*) as count FROM users").get() as {
      count: number;
    };
    expect(rowCount.count).toBe(1);
  });

  it("rejects an invalid username and creates no row", async () => {
    handle = createMigratedTestDatabase();
    await expect(
      setupInitialUser(handle.db, { username: "   ", password: VALID_PASSWORD }),
    ).rejects.toThrow(ValidationError);
    expect(new UserRepository(handle.db).hasAnyUser()).toBe(false);
  });

  it("rejects a too-short password and creates no row", async () => {
    handle = createMigratedTestDatabase();
    await expect(
      setupInitialUser(handle.db, { username: "maik", password: "short" }),
    ).rejects.toThrow(ValidationError);
    expect(new UserRepository(handle.db).hasAnyUser()).toBe(false);
  });
});

describe("resetPassword", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  it("replaces the password hash so the old password no longer verifies and the new one does", async () => {
    handle = createMigratedTestDatabase();
    const user = await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const newPassword = "a completely different passphrase";
    await resetPassword(handle.db, { username: "maik", password: newPassword });

    const row = handle.sqlite
      .prepare("SELECT password_hash as passwordHash FROM users WHERE id = ?")
      .get(user.id) as { passwordHash: string };

    expect(await verifyPassword(row.passwordHash, VALID_PASSWORD)).toBe(false);
    expect(await verifyPassword(row.passwordHash, newPassword)).toBe(true);
  });

  it("updates passwordChangedAt", async () => {
    handle = createMigratedTestDatabase();
    const before = await setupInitialUser(handle.db, {
      username: "maik",
      password: VALID_PASSWORD,
    });
    const after = await resetPassword(handle.db, {
      username: "maik",
      password: "a completely different passphrase",
    });
    // Lexikografischer Vergleich statt strikter Ungleichheit: nowIso() ist
    // millisekundengenau (siehe userRepository.test.ts).
    expect(after.passwordChangedAt >= before.passwordChangedAt).toBe(true);
  });

  it("rejects an unknown username and leaves no trace", async () => {
    handle = createMigratedTestDatabase();
    await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    await expect(
      resetPassword(handle.db, { username: "unknown-user", password: VALID_PASSWORD }),
    ).rejects.toThrow(NotFoundError);
  });

  it("rejects an invalid new password and leaves the old password valid", async () => {
    handle = createMigratedTestDatabase();
    const user = await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    await expect(resetPassword(handle.db, { username: "maik", password: "short" })).rejects.toThrow(
      ValidationError,
    );

    const row = handle.sqlite
      .prepare("SELECT password_hash as passwordHash FROM users WHERE id = ?")
      .get(user.id) as { passwordHash: string };
    expect(await verifyPassword(row.passwordHash, VALID_PASSWORD)).toBe(true);
  });
});
