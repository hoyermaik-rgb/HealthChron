import "dotenv/config";
import { loadConfig, ConfigValidationError } from "../../../config/index";
import { openDatabase } from "../../../database/connection";
import { addHoursIso } from "../domain/sessionExpiry";
import { nowIso } from "../../../services/time";
import { LoginAttemptRepository } from "../repositories/loginAttemptRepository";
import { SessionRepository } from "../repositories/sessionRepository";

/**
 * Bereinigungs-CLI (HC-03.5, docs/RISIKEN.md Risiken 25/27 — "Login-Versuche
 * sind temporäre Sicherheitsdaten", "veraltete Sitzungen"). Löscht
 * `login_attempts`-Einträge und widerrufene/abgelaufene `sessions`-Zeilen,
 * die älter als die Aufbewahrungsfrist sind. Kein eingebauter Scheduler
 * (ADR-006, kein Bedarf für eine neue Cron-Abhängigkeit wie `node-cron`) —
 * der Betreiber richtet den periodischen Aufruf selbst ein (z. B. System-Cron),
 * analog zur bewussten Entscheidung in der HC-03.5-Analyse.
 *
 * `HEALTHCHRON_CLEANUP_RETENTION_DAYS` gehört bewusst NICHT in die zentrale
 * `AppConfig` — der laufende Server braucht diesen Wert nie, nur dieses
 * eigenständige Wartungswerkzeug liest ihn direkt aus der Umgebung.
 *
 * Migriert selbst nicht (gleiches Prinzip wie `migrateCli.ts`/`setupCli.ts` —
 * die Datenbank muss bereits migriert sein).
 */
function resolveRetentionDays(): number {
  const raw = process.env.HEALTHCHRON_CLEANUP_RETENTION_DAYS?.trim() || "30";
  const days = Number(raw);
  if (!Number.isInteger(days) || days < 1) {
    throw new Error(`HEALTHCHRON_CLEANUP_RETENTION_DAYS must be a positive integer, got "${raw}"`);
  }
  return days;
}

function main(): void {
  let config;
  try {
    config = loadConfig();
  } catch (error) {
    if (error instanceof ConfigValidationError) {
      console.error(`Configuration error: ${error.message}`);
      process.exitCode = 1;
      return;
    }
    throw error;
  }

  let retentionDays: number;
  try {
    retentionDays = resolveRetentionDays();
  } catch (error) {
    console.error(`Cleanup failed: ${(error as Error).message}`);
    process.exitCode = 1;
    return;
  }

  const { db, close } = openDatabase(config.databasePath);

  try {
    const cutoffIso = addHoursIso(nowIso(), -retentionDays * 24);

    const deletedLoginAttempts = new LoginAttemptRepository(db).deleteOlderThan(cutoffIso);
    const deletedSessions = new SessionRepository(db).deleteRevokedOrExpiredBefore(cutoffIso);

    // Nur Anzahlen, niemals Inhalte (Fingerprints/Tokens) protokollieren.
    console.log(
      `Cleanup complete: removed ${deletedLoginAttempts} login attempt(s) and ${deletedSessions} session(s) older than ${retentionDays} day(s).`,
    );
  } catch {
    console.error("Cleanup failed: an unexpected error occurred.");
    process.exitCode = 1;
  } finally {
    close();
  }
}

main();
