import fs from "node:fs";
import path from "node:path";
import BetterSqlite3 from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema/index";
import { applyPragmas } from "./pragmas";

export type AppDb = BetterSQLite3Database<typeof schema>;

export interface DatabaseHandle {
  db: AppDb;
  sqlite: BetterSqlite3.Database;
  close: () => void;
}

/**
 * Öffnet die zentrale, serverseitige SQLite-Verbindung. Dies ist die einzige
 * Stelle im Projekt, die eine better-sqlite3-Instanz erzeugt (siehe
 * docs/ENTSCHEIDUNGEN.md ADR-006, "Zentrale Zugriffsschicht").
 */
export function openDatabase(databasePath: string): DatabaseHandle {
  const dir = path.dirname(databasePath);
  if (dir && dir !== "." && !fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const sqlite = new BetterSqlite3(databasePath);
  applyPragmas(sqlite);
  const db = drizzle(sqlite, { schema });

  return {
    db,
    sqlite,
    close: () => sqlite.close(),
  };
}
