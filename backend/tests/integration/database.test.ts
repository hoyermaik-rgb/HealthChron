import { describe, it, expect, afterEach } from "vitest";
import { createMigratedTestDatabase } from "./helpers/testDatabase";
import { runMigrations } from "../../src/database/migrate";
import { checkDatabase } from "../../src/database/verify";

describe("database migrations and pragmas", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  it("opens a test database and applies the first migration", () => {
    handle = createMigratedTestDatabase();
    const result = checkDatabase(handle.sqlite);
    expect(result.tablesOk).toBe(true);
    expect(result.missingTables).toEqual([]);
    expect(result.migrationsApplied).toBeGreaterThan(0);
  });

  it("is idempotent: applying migrations a second time does not error or duplicate", () => {
    handle = createMigratedTestDatabase();
    const before = checkDatabase(handle.sqlite);

    expect(() => runMigrations(handle!.db)).not.toThrow();

    const after = checkDatabase(handle.sqlite);
    expect(after.migrationsApplied).toBe(before.migrationsApplied);
  });

  it("has foreign_keys, busy_timeout, journal_mode and synchronous configured as documented in ADR-006", () => {
    handle = createMigratedTestDatabase();
    const result = checkDatabase(handle.sqlite);

    expect(result.pragmasOk).toBe(true);
    expect(result.pragmas.foreignKeys).toBe(true);
    expect(result.pragmas.busyTimeoutMs).toBe(5000);
    expect(result.pragmas.journalMode).toBe("delete");
    expect(result.pragmas.synchronous).toBe("full");
  });
});
