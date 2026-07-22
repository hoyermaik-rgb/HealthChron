import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./backend/src/database/schema/index.ts",
  out: "./backend/src/database/migrations",
  dbCredentials: {
    url: process.env.HEALTHCHRON_DATABASE_PATH ?? "./data/healthchron.db",
  },
});
