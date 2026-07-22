// tsc kompiliert nur .ts-Dateien; die SQL-Migrationsdateien und deren
// meta/-Journal müssen für den Produktionsbuild separat nach dist/ kopiert
// werden, damit `runMigrations()` (backend/src/database/migrate.ts) sie zur
// Laufzeit über `path.join(__dirname, "migrations")` findet.
const fs = require("node:fs");
const path = require("node:path");

const src = path.join(__dirname, "..", "src", "database", "migrations");
const dest = path.join(__dirname, "..", "dist", "database", "migrations");

fs.rmSync(dest, { recursive: true, force: true });
fs.cpSync(src, dest, { recursive: true });
console.log(`Migrations kopiert: ${src} -> ${dest}`);
