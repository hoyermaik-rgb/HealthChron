import "dotenv/config";
import { loadConfig, ConfigValidationError } from "./config/index";
import { createLogger } from "./services/logger";
import { openDatabase } from "./database/connection";
import { checkDatabase } from "./database/verify";
import { createApp } from "./app";

function main(): void {
  let config;
  try {
    config = loadConfig();
  } catch (error) {
    if (error instanceof ConfigValidationError) {
      console.error(`Configuration error: ${error.message}`);
      process.exit(1);
    }
    throw error;
  }

  const logger = createLogger(config.logLevel);
  const { db, sqlite, close } = openDatabase(config.databasePath);

  // Bevorzugt expliziten Migrationsbefehl statt automatischer Migration beim
  // Produktivstart (siehe docs/fortschritt/HC-01.md, "Migrationsstrategie"):
  // Startabbruch bei nicht migriertem Schema, statt still zu migrieren.
  const dbCheck = checkDatabase(sqlite);
  if (dbCheck.migrationsApplied === 0 || !dbCheck.tablesOk) {
    logger.error("Database schema is not migrated — run `npm run db:migrate` first");
    close();
    process.exit(1);
    return;
  }

  const app = createApp({ config, sqlite, db, logger });

  const server = app.listen(config.port, config.host, () => {
    logger.info("HealthChron backend listening", { port: config.port });
  });

  function shutdown(signal: string): void {
    logger.info("Shutting down", { signal });
    server.close(() => {
      close();
      process.exit(0);
    });
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main();
