import { describe, it, expect } from "vitest";
import { loadConfig, ConfigValidationError } from "../../src/config/index";

describe("loadConfig", () => {
  it("applies sensible defaults when no env vars are set", () => {
    const config = loadConfig({});
    expect(config).toEqual({
      nodeEnv: "development",
      port: 3000,
      host: "0.0.0.0",
      databasePath: "./data/healthchron.db",
      logLevel: "info",
      sessionIdleMinutes: 30,
      sessionAbsoluteHours: 12,
    });
  });

  it("reads valid overrides from the environment", () => {
    const config = loadConfig({
      NODE_ENV: "production",
      PORT: "8080",
      HOST: "127.0.0.1",
      HEALTHCHRON_DATABASE_PATH: "/data/custom.db",
      LOG_LEVEL: "debug",
      HEALTHCHRON_SESSION_IDLE_MINUTES: "15",
      HEALTHCHRON_SESSION_ABSOLUTE_HOURS: "24",
    });
    expect(config).toEqual({
      nodeEnv: "production",
      port: 8080,
      host: "127.0.0.1",
      databasePath: "/data/custom.db",
      logLevel: "debug",
      sessionIdleMinutes: 15,
      sessionAbsoluteHours: 24,
    });
  });

  it("rejects an invalid NODE_ENV", () => {
    expect(() => loadConfig({ NODE_ENV: "staging" })).toThrow(ConfigValidationError);
  });

  it("rejects a non-numeric PORT", () => {
    expect(() => loadConfig({ PORT: "not-a-number" })).toThrow(ConfigValidationError);
  });

  it("rejects a PORT out of range", () => {
    expect(() => loadConfig({ PORT: "70000" })).toThrow(ConfigValidationError);
  });

  it("rejects an invalid LOG_LEVEL", () => {
    expect(() => loadConfig({ LOG_LEVEL: "verbose" })).toThrow(ConfigValidationError);
  });

  it("applies the default HEALTHCHRON_SESSION_IDLE_MINUTES when unset", () => {
    expect(loadConfig({}).sessionIdleMinutes).toBe(30);
  });

  it("rejects a non-numeric HEALTHCHRON_SESSION_IDLE_MINUTES", () => {
    expect(() => loadConfig({ HEALTHCHRON_SESSION_IDLE_MINUTES: "not-a-number" })).toThrow(
      ConfigValidationError,
    );
  });

  it("rejects a non-positive HEALTHCHRON_SESSION_IDLE_MINUTES", () => {
    expect(() => loadConfig({ HEALTHCHRON_SESSION_IDLE_MINUTES: "0" })).toThrow(
      ConfigValidationError,
    );
  });

  it("applies the default HEALTHCHRON_SESSION_ABSOLUTE_HOURS when unset", () => {
    expect(loadConfig({}).sessionAbsoluteHours).toBe(12);
  });

  it("rejects a non-numeric HEALTHCHRON_SESSION_ABSOLUTE_HOURS", () => {
    expect(() => loadConfig({ HEALTHCHRON_SESSION_ABSOLUTE_HOURS: "not-a-number" })).toThrow(
      ConfigValidationError,
    );
  });

  it("rejects a non-positive HEALTHCHRON_SESSION_ABSOLUTE_HOURS", () => {
    expect(() => loadConfig({ HEALTHCHRON_SESSION_ABSOLUTE_HOURS: "-1" })).toThrow(
      ConfigValidationError,
    );
  });

  it("collects multiple problems in a single error instead of failing on the first", () => {
    try {
      loadConfig({ NODE_ENV: "staging", LOG_LEVEL: "verbose" });
      expect.fail("expected loadConfig to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigValidationError);
      expect((error as ConfigValidationError).problems).toHaveLength(2);
    }
  });
});
