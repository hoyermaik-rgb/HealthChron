import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { openDatabase, type DatabaseHandle } from "../../../src/database/connection";
import { runMigrations } from "../../../src/database/migrate";

/**
 * Öffnet eine isolierte, temporäre SQLite-Testdatenbank (echte Datei, kein
 * ":memory:") und wendet die Migrationen an. Eine echte Datei statt einer
 * reinen Speicherdatenbank ist hier bewusst gewählt: SQLite erzwingt für
 * ":memory:"-Verbindungen journal_mode="memory" unabhängig von der Anfrage,
 * was den in ADR-006 dokumentierten Pragma-Test (journal_mode="delete")
 * verfälschen würde. Nie die produktive Datenbankdatei in Tests verwenden.
 */
export function createMigratedTestDatabase(): DatabaseHandle & { cleanup: () => void } {
  const dbPath = path.join(os.tmpdir(), `healthchron-test-${randomUUID()}.db`);
  const handle = openDatabase(dbPath);
  runMigrations(handle.db);

  return {
    ...handle,
    cleanup: () => {
      handle.close();
      for (const suffix of ["", "-wal", "-shm", "-journal"]) {
        const file = `${dbPath}${suffix}`;
        if (fs.existsSync(file)) {
          fs.rmSync(file);
        }
      }
    },
  };
}
