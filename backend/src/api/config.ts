import { Router } from "express";
import type { PublicConfigResponse } from "@healthchron/shared";
import { APP_VERSION } from "../version";
import type { AppDependencies } from "../app";

/**
 * Gibt ausschließlich nicht-sensible Laufzeitinformationen zurück. Niemals
 * Datenbankpfad, Paperless-URL, Tokens, interne Dateipfade, Host-Geheimnisse
 * oder komplette Umgebungsvariablen ausgeben (siehe docs/SICHERHEIT.md).
 */
export function createConfigRouter(deps: AppDependencies): Router {
  const router = Router();

  router.get("/config", (_req, res) => {
    const body: PublicConfigResponse = {
      applicationName: "HealthChron",
      version: APP_VERSION,
      environment: deps.config.nodeEnv,
      features: {
        paperless: false,
        authentication: false,
        pwa: false,
      },
    };
    res.status(200).json(body);
  });

  return router;
}
