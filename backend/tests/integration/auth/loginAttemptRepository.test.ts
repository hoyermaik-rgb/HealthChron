import { describe, it, expect, afterEach } from "vitest";
import { createMigratedTestDatabase } from "../helpers/testDatabase";
import { LoginAttemptRepository } from "../../../src/modules/auth/repositories/loginAttemptRepository";

describe("LoginAttemptRepository", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  function repo(): LoginAttemptRepository {
    return new LoginAttemptRepository(handle!.db);
  }

  // Es gibt bewusst keine Repository-Lesemethode (HC-03.5-Territorium, siehe
  // loginAttemptRepository.ts) — Rückgelesen wird hier direkt per SQL.
  it("record() persists a row with the given fingerprints and succeeded flag", () => {
    handle = createMigratedTestDatabase();
    const recorded = repo().record({
      usernameFingerprint: "fp-username",
      sourceFingerprint: "fp-source",
      succeeded: true,
    });

    const row = handle.sqlite
      .prepare(
        `SELECT username_fingerprint as usernameFingerprint,
                source_fingerprint as sourceFingerprint,
                succeeded
         FROM login_attempts WHERE id = ?`,
      )
      .get(recorded.id) as {
      usernameFingerprint: string;
      sourceFingerprint: string;
      succeeded: number;
    };

    expect(row.usernameFingerprint).toBe("fp-username");
    expect(row.sourceFingerprint).toBe("fp-source");
    expect(Boolean(row.succeeded)).toBe(true);
  });

  it("allows multiple records for the same fingerprint without collision", () => {
    handle = createMigratedTestDatabase();
    repo().record({
      usernameFingerprint: "fp-repeat",
      sourceFingerprint: "fp-source",
      succeeded: false,
    });
    repo().record({
      usernameFingerprint: "fp-repeat",
      sourceFingerprint: "fp-source",
      succeeded: false,
    });

    const rowCount = handle.sqlite
      .prepare("SELECT count(*) as count FROM login_attempts WHERE username_fingerprint = ?")
      .get("fp-repeat") as { count: number };
    expect(rowCount.count).toBe(2);
  });
});
