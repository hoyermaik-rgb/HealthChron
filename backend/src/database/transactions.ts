import type { AppDb } from "./connection";

/**
 * Zentraler Transaktions-Helper (siehe docs/ENTSCHEIDUNGEN.md ADR-006,
 * Abschnitt "Transaktionen"). HC-01 enthält noch keine fachlichen
 * Mehrtabellenoperationen, aber der Helper wird bereits jetzt angelegt und
 * getestet (Commit + Rollback), damit spätere Phasen ihn direkt verwenden
 * können, statt eigene Transaktionslogik zu erfinden.
 *
 * Wirft `fn` einen Fehler, rollt better-sqlite3 die gesamte Transaktion
 * automatisch zurück; der Fehler wird unverändert weitergereicht.
 */
export function withTransaction<T>(db: AppDb, fn: (tx: AppDb) => T): T {
  return db.transaction((tx) => fn(tx));
}
