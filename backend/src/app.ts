import fs from "node:fs";
import path from "node:path";
import express, { type Express } from "express";
import type BetterSqlite3 from "better-sqlite3";
import type { AppDb } from "./database/connection";
import type { AppConfig } from "./config/index";
import type { Logger } from "./services/logger";
import { createHealthRouter } from "./api/health";
import { createVersionRouter } from "./api/version";
import { createConfigRouter } from "./api/config";
import { createAuthRouter } from "./api/auth";
import { notFoundHandler, createErrorHandler } from "./middleware/errorHandler";
import { createSecurityHeadersMiddleware } from "./middleware/securityHeadersMiddleware";

export interface AppDependencies {
  config: AppConfig;
  sqlite: BetterSqlite3.Database;
  // Drizzle-Handle über derselben better-sqlite3-Verbindung wie `sqlite`
  // (siehe database/connection.ts#openDatabase). Die drei bestehenden
  // Router (health/version/config) kamen bisher ohne aus, weil sie die
  // Datenbank nicht anfassen — der neue Auth-Router ist der erste, der
  // Repositories braucht, daher hier ergänzt.
  db: AppDb;
  logger: Logger;
}

// Monorepo-Layout: backend/{src,dist} und frontend/dist liegen als Geschwister
// unter dem Projekt-Root. Gilt unverändert sowohl für `tsx` (aus backend/src)
// als auch für den kompilierten Build (aus backend/dist) sowie im Docker-Image,
// solange dort dieselbe relative Verzeichnisstruktur beibehalten wird.
const FRONTEND_DIST = path.join(__dirname, "..", "..", "frontend", "dist");

/**
 * Baut die Express-App aus expliziten Abhängigkeiten (keine globalen
 * Singletons), damit Integrationstests eine eigene Testdatenbank/Config
 * durchreichen können, ohne einen echten Serverprozess zu starten.
 *
 * Liefert zusätzlich das gebaute Frontend aus, sofern `frontend/dist`
 * vorhanden ist (Produktions-/Docker-Fall: ein Container, ein Prozess, ein
 * Port für API und Weboberfläche — siehe docs/ARCHITEKTUR.md). In Tests
 * existiert `frontend/dist` typischerweise nicht, dann bleibt die App eine
 * reine JSON-API.
 */
export function createApp(deps: AppDependencies): Express {
  const app = express();
  app.disable("x-powered-by");

  // Trusted-Proxy-Konfiguration (HC-03.5, config/index.ts#trustProxy,
  // docs/RISIKEN.md Risiko 34). Muss vor jeder Nutzung von `req.ip`
  // gesetzt sein (Rate-Limiting-Quell-Fingerprint in api/auth.ts). Default
  // `false` — kein Reverse Proxy wird vertraut, solange nicht explizit
  // konfiguriert.
  app.set("trust proxy", deps.config.trustProxy);

  // Sicherheitsheader (HC-03.5) global vor allen Routern, damit kein
  // Endpunkt versehentlich ausgelassen wird.
  app.use(createSecurityHeadersMiddleware({ nodeEnv: deps.config.nodeEnv }));

  // Nur für die POST-Routen des Auth-Routers nötig (JSON-Bodies bei
  // Login) — die übrigen Router sind reine GET-Endpunkte ohne Body.
  // Express' eingebauter Parser, keine neue Abhängigkeit (ADR-006).
  app.use(express.json());

  app.use("/api", createHealthRouter(deps));
  app.use("/api", createVersionRouter(deps));
  app.use("/api", createConfigRouter(deps));
  app.use("/api", createAuthRouter(deps));
  app.use("/api", notFoundHandler);

  if (fs.existsSync(FRONTEND_DIST)) {
    app.use(express.static(FRONTEND_DIST));
    app.get(/^\/(?!api\/).*/, (_req, res) => {
      res.sendFile(path.join(FRONTEND_DIST, "index.html"));
    });
  } else {
    app.use(notFoundHandler);
  }

  app.use(createErrorHandler(deps.logger));

  return app;
}
