import type BetterSqlite3 from "better-sqlite3";

export interface PragmaSettings {
  foreignKeys: boolean;
  busyTimeoutMs: number;
  journalMode: string;
  synchronous: "off" | "normal" | "full" | "extra";
}

/**
 * Verbindliche Pragma-Werte laut docs/ENTSCHEIDUNGEN.md ADR-006.
 *
 * journal_mode bleibt bewusst "delete" (nicht "wal"): WAL würde zusätzliche
 * -wal/-shm-Dateien erzeugen, deren Backup-Verhalten noch nicht getestet und
 * dokumentiert ist (Backup-Verschlüsselung/-Strategie ist ADR-008, weiterhin
 * offen). Vor einem Wechsel auf WAL müssen Checkpoint- und Backup-Verhalten
 * geprüft werden — siehe docs/RISIKEN.md.
 *
 * synchronous = "full" priorisiert Datenhaltbarkeit vor Schreibgeschwindigkeit,
 * wie in ADR-006 für Gesundheitsdaten gefordert.
 */
export const REQUIRED_PRAGMAS: PragmaSettings = {
  foreignKeys: true,
  busyTimeoutMs: 5000,
  journalMode: "delete",
  synchronous: "full",
};

const SYNCHRONOUS_LABELS: Record<number, PragmaSettings["synchronous"]> = {
  0: "off",
  1: "normal",
  2: "full",
  3: "extra",
};

export function applyPragmas(
  db: BetterSqlite3.Database,
  pragmas: PragmaSettings = REQUIRED_PRAGMAS,
): void {
  db.pragma(`foreign_keys = ${pragmas.foreignKeys ? "ON" : "OFF"}`);
  db.pragma(`busy_timeout = ${pragmas.busyTimeoutMs}`);
  db.pragma(`journal_mode = ${pragmas.journalMode}`);
  db.pragma(`synchronous = ${pragmas.synchronous}`);
}

export function readPragmas(db: BetterSqlite3.Database): PragmaSettings {
  const foreignKeys = db.pragma("foreign_keys", { simple: true }) as number;
  const busyTimeoutMs = db.pragma("busy_timeout", { simple: true }) as number;
  const journalMode = db.pragma("journal_mode", { simple: true }) as string;
  const synchronousCode = db.pragma("synchronous", { simple: true }) as number;

  return {
    foreignKeys: Boolean(foreignKeys),
    busyTimeoutMs: Number(busyTimeoutMs),
    journalMode: String(journalMode),
    synchronous: SYNCHRONOUS_LABELS[synchronousCode] ?? "off",
  };
}

export function pragmasMatchRequired(actual: PragmaSettings): boolean {
  return (
    actual.foreignKeys === REQUIRED_PRAGMAS.foreignKeys &&
    actual.busyTimeoutMs === REQUIRED_PRAGMAS.busyTimeoutMs &&
    actual.journalMode === REQUIRED_PRAGMAS.journalMode &&
    actual.synchronous === REQUIRED_PRAGMAS.synchronous
  );
}
