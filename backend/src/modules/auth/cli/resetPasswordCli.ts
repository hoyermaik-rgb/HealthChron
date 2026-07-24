import "dotenv/config";
import { loadConfig, ConfigValidationError } from "../../../config/index";
import { openDatabase } from "../../../database/connection";
import { resetPassword } from "../authService";
import { AuthError, NotFoundError, ValidationError } from "../domain/errors";
import { CliUsageError } from "./cliUsageError";
import { promptLine, promptSecret } from "./promptSecret";

/**
 * CLI-Passwort-Wiederherstellung (HC-03.3,
 * docs/specs/Authentifizierung.md: "Passwort-Wiederherstellung
 * ausschließlich über ein CLI-Werkzeug mit administrativem Zugriff auf das
 * selbst gehostete System, keine E-Mail-basierte Wiederherstellung"). Kein
 * Recovery-Code, kein Sicherheitsfragen-Mechanismus: Die
 * Wiederherstellung besteht ausschließlich darin, ein neues Passwort über
 * diesen lokal ausgeführten Befehl zu setzen (Auftrag Abschnitt 8). Der
 * alte Hash wird nicht zurückgelesen oder angezeigt, nur überschrieben.
 *
 * Aufrufarten wie setupCli.ts: interaktiv oder über
 * `HEALTHCHRON_RESET_USERNAME`/`HEALTHCHRON_RESET_PASSWORD`.
 */
async function resolveCredentials(): Promise<{ username: string; password: string }> {
  const envUsername = process.env.HEALTHCHRON_RESET_USERNAME;
  const envPassword = process.env.HEALTHCHRON_RESET_PASSWORD;

  if (envUsername !== undefined || envPassword !== undefined) {
    if (envUsername === undefined || envPassword === undefined) {
      throw new CliUsageError(
        "Both HEALTHCHRON_RESET_USERNAME and HEALTHCHRON_RESET_PASSWORD must be set together for non-interactive password reset",
      );
    }
    return { username: envUsername, password: envPassword };
  }

  const username = await promptLine("Username: ");
  const password = await promptSecret("New password: ");
  const confirmPassword = await promptSecret("Confirm new password: ");
  if (password !== confirmPassword) {
    throw new CliUsageError("Passwords do not match");
  }
  return { username, password };
}

async function main(): Promise<void> {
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

  const { db, close } = openDatabase(config.databasePath);

  try {
    const credentials = await resolveCredentials();
    const user = await resetPassword(db, credentials);
    console.log(`Password for user "${user.username}" was reset successfully.`);
  } catch (error) {
    if (error instanceof NotFoundError) {
      console.error("Password reset failed: no matching user was found.");
    } else if (error instanceof ValidationError) {
      console.error(`Password reset failed: ${error.message}`);
    } else if (error instanceof AuthError) {
      console.error(`Password reset failed: ${error.message}`);
    } else if (error instanceof CliUsageError) {
      console.error(`Password reset failed: ${error.message}`);
    } else {
      console.error("Password reset failed: an unexpected error occurred.");
    }
    process.exitCode = 1;
  } finally {
    close();
  }
}

main();
