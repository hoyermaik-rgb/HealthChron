import "dotenv/config";
import { loadConfig, ConfigValidationError } from "../../../config/index";
import { openDatabase } from "../../../database/connection";
import { setupInitialUser } from "../authService";
import { AuthError, InvalidStateError, ValidationError } from "../domain/errors";
import { CliUsageError } from "./cliUsageError";
import { promptLine, promptSecret } from "./promptSecret";

/**
 * CLI-Ersteinrichtung des initialen Benutzerkontos (HC-03.3,
 * docs/specs/Authentifizierung.md: "Das erste Konto entsteht ausschließlich
 * über ein CLI-Werkzeug"). Rein serverseitig/lokal, keine Weboberfläche.
 *
 * Setzt eine bereits migrierte Datenbank voraus (`npm run db:migrate`) —
 * führt selbst keine Migration aus, siehe `_FORTSCHRITT.md`, "keine
 * automatische Migration ... ohne neue Entscheidung".
 *
 * Zwei Aufrufarten (Auftrag Abschnitt 3, "interaktiv oder über sichere,
 * dokumentierte Parameter"):
 * - interaktiv: fragt Anmeldename und Passwort (zweimal, zur Bestätigung)
 *   ab, Passworteingabe ohne Terminal-Echo.
 * - nichtinteraktiv: `HEALTHCHRON_SETUP_USERNAME` und
 *   `HEALTHCHRON_SETUP_PASSWORD` als Umgebungsvariablen (nicht als
 *   Kommandozeilenargument, das in der Shell-Historie und `ps` sichtbar
 *   wäre) — für Automatisierung und Tests.
 */
async function resolveCredentials(): Promise<{ username: string; password: string }> {
  const envUsername = process.env.HEALTHCHRON_SETUP_USERNAME;
  const envPassword = process.env.HEALTHCHRON_SETUP_PASSWORD;

  if (envUsername !== undefined || envPassword !== undefined) {
    if (envUsername === undefined || envPassword === undefined) {
      throw new CliUsageError(
        "Both HEALTHCHRON_SETUP_USERNAME and HEALTHCHRON_SETUP_PASSWORD must be set together for non-interactive setup",
      );
    }
    return { username: envUsername, password: envPassword };
  }

  const username = await promptLine("Username: ");
  const password = await promptSecret("Password: ");
  const confirmPassword = await promptSecret("Confirm password: ");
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
    const user = await setupInitialUser(db, credentials);
    console.log(`Initial user "${user.username}" was created successfully (id: ${user.id}).`);
  } catch (error) {
    if (error instanceof InvalidStateError) {
      console.error("Setup failed: the initial user has already been set up.");
    } else if (error instanceof ValidationError) {
      console.error(`Setup failed: ${error.message}`);
    } else if (error instanceof AuthError) {
      // ConflictError/NotFoundError/DatabaseFailureError: message text is
      // controlled by domain/errors.ts and never contains secrets or raw
      // SQL (see mapDatabaseError).
      console.error(`Setup failed: ${error.message}`);
    } else if (error instanceof CliUsageError) {
      console.error(`Setup failed: ${error.message}`);
    } else {
      // Unknown/unexpected error: no message text, to avoid ever leaking
      // internal details (Auftrag Abschnitt 9, "keine Stacktraces im
      // normalen CLI-Betrieb").
      console.error("Setup failed: an unexpected error occurred.");
    }
    process.exitCode = 1;
  } finally {
    close();
  }
}

main();
