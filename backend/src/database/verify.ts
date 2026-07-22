import type BetterSqlite3 from "better-sqlite3";
import { pragmasMatchRequired, readPragmas, type PragmaSettings } from "./pragmas";

export interface DatabaseCheckResult {
  ok: boolean;
  pragmasOk: boolean;
  pragmas: PragmaSettings;
  tablesOk: boolean;
  missingTables: string[];
  migrationsApplied: number;
}

const REQUIRED_TECHNICAL_TABLES = ["settings", "audit_log"];
const DRIZZLE_MIGRATIONS_TABLE = "__drizzle_migrations";

/**
 * Prüft den technischen Zustand der Datenbank: Pragmas, technische Tabellen,
 * Anzahl angewendeter Migrationen (aus Drizzles eigener Migrationshistorie).
 * Wird sowohl von `db:check` (CLI) als auch von GET /health verwendet.
 */
export function checkDatabase(sqlite: BetterSqlite3.Database): DatabaseCheckResult {
  const pragmas = readPragmas(sqlite);
  const pragmasOk = pragmasMatchRequired(pragmas);

  const existingTables = sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
    .all() as Array<{ name: string }>;
  const tableNames = new Set(existingTables.map((t) => t.name));

  const missingTables = REQUIRED_TECHNICAL_TABLES.filter((t) => !tableNames.has(t));
  const tablesOk = missingTables.length === 0;

  let migrationsApplied = 0;
  if (tableNames.has(DRIZZLE_MIGRATIONS_TABLE)) {
    const row = sqlite
      .prepare(`SELECT COUNT(*) as count FROM ${DRIZZLE_MIGRATIONS_TABLE}`)
      .get() as { count: number };
    migrationsApplied = row.count;
  }

  return {
    ok: pragmasOk && tablesOk && migrationsApplied > 0,
    pragmasOk,
    pragmas,
    tablesOk,
    missingTables,
    migrationsApplied,
  };
}
