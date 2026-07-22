import "dotenv/config";
import { loadConfig, ConfigValidationError } from "../config/index";
import { openDatabase } from "./connection";
import { checkDatabase } from "./verify";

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

  const { sqlite, close } = openDatabase(config.databasePath);

  try {
    const result = checkDatabase(sqlite);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) {
      process.exitCode = 1;
    }
  } finally {
    close();
  }
}

main();
