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

  function setAttemptedAt(usernameFingerprint: string, isoTimestamp: string): void {
    handle!.sqlite
      .prepare("UPDATE login_attempts SET attempted_at = ? WHERE username_fingerprint = ?")
      .run(isoTimestamp, usernameFingerprint);
  }

  describe("countRecentFailures", () => {
    it("counts only failed attempts, not successful ones", () => {
      handle = createMigratedTestDatabase();
      repo().record({ usernameFingerprint: "fp-a", sourceFingerprint: "fp-s", succeeded: false });
      repo().record({ usernameFingerprint: "fp-a", sourceFingerprint: "fp-s", succeeded: true });
      repo().record({ usernameFingerprint: "fp-a", sourceFingerprint: "fp-s", succeeded: false });

      const sinceIso = new Date(Date.now() - 60_000).toISOString();
      expect(repo().countRecentFailures("fp-a", sinceIso)).toBe(2);
    });

    it("does not count attempts before sinceIso", () => {
      handle = createMigratedTestDatabase();
      repo().record({ usernameFingerprint: "fp-b", sourceFingerprint: "fp-s", succeeded: false });
      setAttemptedAt("fp-b", new Date(Date.now() - 60 * 60_000).toISOString());

      const sinceIso = new Date(Date.now() - 60_000).toISOString();
      expect(repo().countRecentFailures("fp-b", sinceIso)).toBe(0);
    });

    it("does not count attempts for a different username fingerprint", () => {
      handle = createMigratedTestDatabase();
      repo().record({ usernameFingerprint: "fp-c", sourceFingerprint: "fp-s", succeeded: false });

      const sinceIso = new Date(Date.now() - 60_000).toISOString();
      expect(repo().countRecentFailures("fp-other", sinceIso)).toBe(0);
    });
  });

  describe("countRecentAttempts", () => {
    it("counts both successful and failed attempts (deliberately asymmetric vs. countRecentFailures)", () => {
      handle = createMigratedTestDatabase();
      repo().record({
        usernameFingerprint: "fp-x",
        sourceFingerprint: "fp-source-a",
        succeeded: false,
      });
      repo().record({
        usernameFingerprint: "fp-y",
        sourceFingerprint: "fp-source-a",
        succeeded: true,
      });

      const sinceIso = new Date(Date.now() - 60_000).toISOString();
      expect(repo().countRecentAttempts("fp-source-a", sinceIso)).toBe(2);
    });

    it("does not count attempts before sinceIso", () => {
      handle = createMigratedTestDatabase();
      repo().record({
        usernameFingerprint: "fp-z",
        sourceFingerprint: "fp-source-b",
        succeeded: false,
      });
      handle.sqlite
        .prepare("UPDATE login_attempts SET attempted_at = ? WHERE source_fingerprint = ?")
        .run(new Date(Date.now() - 60 * 60_000).toISOString(), "fp-source-b");

      const sinceIso = new Date(Date.now() - 60_000).toISOString();
      expect(repo().countRecentAttempts("fp-source-b", sinceIso)).toBe(0);
    });
  });

  describe("deleteOlderThan", () => {
    it("deletes only attempts strictly before the cutoff and returns the deleted count", () => {
      handle = createMigratedTestDatabase();
      repo().record({ usernameFingerprint: "fp-old", sourceFingerprint: "fp-s", succeeded: false });
      setAttemptedAt("fp-old", new Date(Date.now() - 60 * 60_000).toISOString());
      repo().record({ usernameFingerprint: "fp-new", sourceFingerprint: "fp-s", succeeded: false });

      const cutoffIso = new Date(Date.now() - 60_000).toISOString();
      const deleted = repo().deleteOlderThan(cutoffIso);

      expect(deleted).toBe(1);
      const remaining = handle.sqlite
        .prepare("SELECT username_fingerprint as usernameFingerprint FROM login_attempts")
        .all() as { usernameFingerprint: string }[];
      expect(remaining.map((row) => row.usernameFingerprint)).toEqual(["fp-new"]);
    });

    it("returns 0 when nothing is old enough to delete", () => {
      handle = createMigratedTestDatabase();
      repo().record({
        usernameFingerprint: "fp-fresh",
        sourceFingerprint: "fp-s",
        succeeded: false,
      });

      const cutoffIso = new Date(Date.now() - 60 * 60_000).toISOString();
      expect(repo().deleteOlderThan(cutoffIso)).toBe(0);
    });
  });
});
