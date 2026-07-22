import "dotenv/config";
import { loadConfig, ConfigValidationError } from "../config/index";
import { createLogger } from "../services/logger";
import { openDatabase } from "./connection";
import { runMigrations } from "./migrate";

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

  const logger = createLogger(config.logLevel);
  const { db, close } = openDatabase(config.databasePath);

  try {
    runMigrations(db);
    logger.info("Migrations applied successfully");
  } catch (error) {
    logger.error("Migration failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    process.exitCode = 1;
  } finally {
    close();
  }
}

main();
