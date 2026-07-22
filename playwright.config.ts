import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const DB_PATH = "./data/e2e-test.db";

/**
 * Baut Backend + Frontend, migriert eine eigene, isolierte E2E-Testdatenbank
 * (nie die produktive `data/healthchron.db`) und startet den kombinierten
 * Server (API + ausgeliefertes Frontend über denselben Port, siehe
 * backend/src/app.ts).
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: BASE_URL,
  },
  webServer: {
    command: `npm run build && HEALTHCHRON_DATABASE_PATH=${DB_PATH} npm run db:migrate && HEALTHCHRON_DATABASE_PATH=${DB_PATH} PORT=${PORT} node backend/dist/server.js`,
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
