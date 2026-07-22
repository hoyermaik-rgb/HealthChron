import path from "node:path";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import type { AppDb } from "./connection";

export const MIGRATIONS_FOLDER = path.join(__dirname, "migrations");

/**
 * Wendet alle noch nicht angewendeten Migrationen an. Drizzle führt dazu eine
 * eigene interne Migrationshistorie (Tabelle `__drizzle_migrations`,
 * Hash + Zeitstempel je Migrationsdatei). Diese ist die alleinige Quelle für
 * "welche Migration wurde wann angewendet" — siehe docs/fortschritt/HC-01.md,
 * Abschnitt "Migrationsstrategie", für die Begründung gegen eine zusätzliche
 * eigene `schema_version`-Tabelle.
 *
 * Wiederholtes Aufrufen auf einer bereits migrierten Datenbank ist idempotent:
 * Drizzle überspringt bereits angewendete Migrationen anhand des Hashes.
 */
export function runMigrations(db: AppDb): void {
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
}
