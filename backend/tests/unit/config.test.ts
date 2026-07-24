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
      rateLimitUserMaxFailures: 5,
      rateLimitUserWindowMinutes: 15,
      rateLimitSourceMaxAttempts: 20,
      rateLimitSourceWindowMinutes: 15,
      trustProxy: false,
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
      HEALTHCHRON_RATE_LIMIT_USER_MAX_FAILURES: "3",
      HEALTHCHRON_RATE_LIMIT_USER_WINDOW_MINUTES: "10",
      HEALTHCHRON_RATE_LIMIT_SOURCE_MAX_ATTEMPTS: "50",
      HEALTHCHRON_RATE_LIMIT_SOURCE_WINDOW_MINUTES: "20",
      HEALTHCHRON_TRUST_PROXY: "loopback",
    });
    expect(config).toEqual({
      nodeEnv: "production",
      port: 8080,
      host: "127.0.0.1",
      databasePath: "/data/custom.db",
      logLevel: "debug",
      sessionIdleMinutes: 15,
      sessionAbsoluteHours: 24,
      rateLimitUserMaxFailures: 3,
      rateLimitUserWindowMinutes: 10,
      rateLimitSourceMaxAttempts: 50,
      rateLimitSourceWindowMinutes: 20,
      trustProxy: "loopback",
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

  it("applies the default rate-limit thresholds when unset", () => {
    const config = loadConfig({});
    expect(config.rateLimitUserMaxFailures).toBe(5);
    expect(config.rateLimitUserWindowMinutes).toBe(15);
    expect(config.rateLimitSourceMaxAttempts).toBe(20);
    expect(config.rateLimitSourceWindowMinutes).toBe(15);
  });

  it.each([
    "HEALTHCHRON_RATE_LIMIT_USER_MAX_FAILURES",
    "HEALTHCHRON_RATE_LIMIT_USER_WINDOW_MINUTES",
    "HEALTHCHRON_RATE_LIMIT_SOURCE_MAX_ATTEMPTS",
    "HEALTHCHRON_RATE_LIMIT_SOURCE_WINDOW_MINUTES",
  ])("rejects a non-numeric %s", (key) => {
    expect(() => loadConfig({ [key]: "not-a-number" })).toThrow(ConfigValidationError);
  });

  it.each([
    "HEALTHCHRON_RATE_LIMIT_USER_MAX_FAILURES",
    "HEALTHCHRON_RATE_LIMIT_USER_WINDOW_MINUTES",
    "HEALTHCHRON_RATE_LIMIT_SOURCE_MAX_ATTEMPTS",
    "HEALTHCHRON_RATE_LIMIT_SOURCE_WINDOW_MINUTES",
  ])("rejects a non-positive %s", (key) => {
    expect(() => loadConfig({ [key]: "0" })).toThrow(ConfigValidationError);
  });

  it("applies trustProxy=false by default", () => {
    expect(loadConfig({}).trustProxy).toBe(false);
  });

  it('accepts an explicit "false" for HEALTHCHRON_TRUST_PROXY', () => {
    expect(loadConfig({ HEALTHCHRON_TRUST_PROXY: "false" }).trustProxy).toBe(false);
  });

  it('rejects "true" for HEALTHCHRON_TRUST_PROXY (blanket proxy trust is not allowed)', () => {
    expect(() => loadConfig({ HEALTHCHRON_TRUST_PROXY: "true" })).toThrow(ConfigValidationError);
  });

  it("accepts a positive integer hop count for HEALTHCHRON_TRUST_PROXY", () => {
    expect(loadConfig({ HEALTHCHRON_TRUST_PROXY: "2" }).trustProxy).toBe(2);
  });

  it.each(["loopback", "linklocal", "uniquelocal"])(
    "accepts the Express preset %s for HEALTHCHRON_TRUST_PROXY",
    (preset) => {
      expect(loadConfig({ HEALTHCHRON_TRUST_PROXY: preset }).trustProxy).toBe(preset);
    },
  );

  it("accepts a comma-separated list of IPv4 addresses/CIDR ranges for HEALTHCHRON_TRUST_PROXY", () => {
    const value = "10.0.0.1,192.168.1.0/24";
    expect(loadConfig({ HEALTHCHRON_TRUST_PROXY: value }).trustProxy).toBe(value);
  });

  it("accepts an IPv6 address for HEALTHCHRON_TRUST_PROXY", () => {
    expect(loadConfig({ HEALTHCHRON_TRUST_PROXY: "::1" }).trustProxy).toBe("::1");
  });

  it("rejects an unrecognized string for HEALTHCHRON_TRUST_PROXY", () => {
    expect(() => loadConfig({ HEALTHCHRON_TRUST_PROXY: "not-an-address-or-preset" })).toThrow(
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
