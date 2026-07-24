import { describe, it, expect, afterEach } from "vitest";
import request from "supertest";
import { isHealthResponse, isVersionResponse, isPublicConfigResponse } from "@healthchron/shared";
import { createMigratedTestDatabase } from "./helpers/testDatabase";
import { openDatabase, type DatabaseHandle } from "../../src/database/connection";
import { createApp } from "../../src/app";
import { createLogger } from "../../src/services/logger";
import type { AppConfig } from "../../src/config/index";

function testConfig(): AppConfig {
  return {
    nodeEnv: "test",
    port: 0,
    host: "127.0.0.1",
    databasePath: ":memory:",
    logLevel: "error",
    sessionIdleMinutes: 30,
    sessionAbsoluteHours: 12,
    rateLimitUserMaxFailures: 5,
    rateLimitUserWindowMinutes: 15,
    rateLimitSourceMaxAttempts: 20,
    rateLimitSourceWindowMinutes: 15,
    trustProxy: false,
  };
}

describe("API integration", () => {
  let handle: (DatabaseHandle & { cleanup?: () => void }) | undefined;

  afterEach(() => {
    if (handle?.cleanup) {
      handle.cleanup();
    } else {
      handle?.close();
    }
    handle = undefined;
  });

  it("GET /api/health reports a real, migrated database as ok", async () => {
    handle = createMigratedTestDatabase();
    const app = createApp({
      config: testConfig(),
      sqlite: handle.sqlite,
      db: handle.db,
      logger: createLogger("error"),
    });

    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(isHealthResponse(response.body)).toBe(true);
    expect(response.body.database.status).toBe("ok");
  });

  it("GET /api/health reports database status error when the schema is not migrated", async () => {
    handle = openDatabase(":memory:"); // bewusst nicht migriert
    const app = createApp({
      config: testConfig(),
      sqlite: handle.sqlite,
      db: handle.db,
      logger: createLogger("error"),
    });

    const response = await request(app).get("/api/health");

    expect(response.status).toBe(503);
    expect(isHealthResponse(response.body)).toBe(true);
    expect(response.body.database.status).toBe("error");
  });

  it("GET /api/version returns the current application version", async () => {
    handle = createMigratedTestDatabase();
    const app = createApp({
      config: testConfig(),
      sqlite: handle.sqlite,
      db: handle.db,
      logger: createLogger("error"),
    });

    const response = await request(app).get("/api/version");

    expect(response.status).toBe(200);
    expect(isVersionResponse(response.body)).toBe(true);
    expect(response.body.version).toBe("0.1.0");
  });

  it("GET /api/config returns only public information, no secrets or paths", async () => {
    handle = createMigratedTestDatabase();
    const app = createApp({
      config: testConfig(),
      sqlite: handle.sqlite,
      db: handle.db,
      logger: createLogger("error"),
    });

    const response = await request(app).get("/api/config");

    expect(response.status).toBe(200);
    expect(isPublicConfigResponse(response.body)).toBe(true);
    const raw = JSON.stringify(response.body);
    expect(raw).not.toContain("data/");
    expect(raw).not.toContain(".db");
    expect(raw).not.toMatch(/token/i);
  });

  it("GET /api/unknown returns a generic 404", async () => {
    handle = createMigratedTestDatabase();
    const app = createApp({
      config: testConfig(),
      sqlite: handle.sqlite,
      db: handle.db,
      logger: createLogger("error"),
    });

    const response = await request(app).get("/api/unknown");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "not_found" });
  });
});
