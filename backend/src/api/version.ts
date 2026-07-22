import { Router } from "express";
import type { VersionResponse } from "@healthchron/shared";
import { APP_VERSION } from "../version";
import type { AppDependencies } from "../app";

export function createVersionRouter(deps: AppDependencies): Router {
  const router = Router();

  router.get("/version", (_req, res) => {
    const body: VersionResponse = {
      name: "HealthChron",
      version: APP_VERSION,
      environment: deps.config.nodeEnv,
    };
    res.status(200).json(body);
  });

  return router;
}
