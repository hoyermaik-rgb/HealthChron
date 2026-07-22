import { Router } from "express";
import type { HealthResponse } from "@healthchron/shared";
import { APP_VERSION } from "../version";
import { checkDatabase } from "../database/verify";
import type { AppDependencies } from "../app";

export function createHealthRouter(deps: AppDependencies): Router {
  const router = Router();

  router.get("/health", (_req, res) => {
    let databaseStatus: "ok" | "error" = "error";

    try {
      const result = checkDatabase(deps.sqlite);
      databaseStatus = result.ok ? "ok" : "error";
    } catch (error) {
      deps.logger.error("Health check failed to reach database", {
        error: error instanceof Error ? error.message : String(error),
      });
      databaseStatus = "error";
    }

    const body: HealthResponse = {
      status: databaseStatus,
      service: "healthchron",
      version: APP_VERSION,
      database: { status: databaseStatus },
    };

    res.status(databaseStatus === "ok" ? 200 : 503).json(body);
  });

  return router;
}
