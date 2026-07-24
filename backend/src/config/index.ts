const VALID_NODE_ENVS = ["development", "test", "production"] as const;
type NodeEnv = (typeof VALID_NODE_ENVS)[number];

const VALID_LOG_LEVELS = ["debug", "info", "warn", "error"] as const;
export type LogLevel = (typeof VALID_LOG_LEVELS)[number];

export interface AppConfig {
  nodeEnv: NodeEnv;
  port: number;
  host: string;
  databasePath: string;
  logLevel: LogLevel;
  sessionIdleMinutes: number;
  sessionAbsoluteHours: number;
  rateLimitUserMaxFailures: number;
  rateLimitUserWindowMinutes: number;
  rateLimitSourceMaxAttempts: number;
  rateLimitSourceWindowMinutes: number;
  /**
   * Express' `trust proxy`-Einstellung (HC-03.5, docs/RISIKEN.md Risiko 34).
   * `false` (Default): kein Reverse Proxy wird vertraut, `req.ip` ist die
   * echte Socket-Adresse. `number`: Anzahl vertrauenswürdiger Hops.
   * `string`: Express-Presets (`"loopback"`/`"linklocal"`/`"uniquelocal"`)
   * oder eine kommagetrennte Liste konkreter Adressen/CIDR-Bereiche.
   * Niemals `true` (siehe `loadConfig`, wird explizit abgelehnt) —
   * pauschales Vertrauen aller Proxies würde beliebige `X-Forwarded-For`-
   * Header angreifbar machen und das quellbasierte Rate Limiting aushebeln.
   */
  trustProxy: boolean | number | string;
}

export class ConfigValidationError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Invalid configuration: ${problems.join("; ")}`);
    this.name = "ConfigValidationError";
  }
}

function isOneOf<T extends string>(value: string, allowed: readonly T[]): value is T {
  return (allowed as readonly string[]).includes(value);
}

/**
 * Reads and validates the minimal set of environment variables the backend needs.
 * Never logs or echoes the full environment — only named, individually validated keys.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const problems: string[] = [];

  const rawNodeEnv = env.NODE_ENV?.trim() || "development";
  if (!isOneOf(rawNodeEnv, VALID_NODE_ENVS)) {
    problems.push(`NODE_ENV must be one of ${VALID_NODE_ENVS.join(", ")}, got "${rawNodeEnv}"`);
  }

  const rawPort = env.PORT?.trim() || "3000";
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    problems.push(`PORT must be an integer between 1 and 65535, got "${rawPort}"`);
  }

  const host = env.HOST?.trim() || "0.0.0.0";
  if (host.length === 0) {
    problems.push("HOST must not be empty");
  }

  const databasePath = env.HEALTHCHRON_DATABASE_PATH?.trim() || "./data/healthchron.db";
  if (databasePath.length === 0) {
    problems.push("HEALTHCHRON_DATABASE_PATH must not be empty");
  }

  const rawLogLevel = env.LOG_LEVEL?.trim() || "info";
  if (!isOneOf(rawLogLevel, VALID_LOG_LEVELS)) {
    problems.push(`LOG_LEVEL must be one of ${VALID_LOG_LEVELS.join(", ")}, got "${rawLogLevel}"`);
  }

  // Sitzungsdauern (HC-03.4, docs/specs/Authentifizierung.md
  // "Sitzungsmodell (Konzept)"): gleitendes Idle-Fenster und harte
  // absolute Obergrenze, beide konfigurierbar statt hartkodiert.
  const rawSessionIdleMinutes = env.HEALTHCHRON_SESSION_IDLE_MINUTES?.trim() || "30";
  const sessionIdleMinutes = Number(rawSessionIdleMinutes);
  if (!Number.isInteger(sessionIdleMinutes) || sessionIdleMinutes < 1) {
    problems.push(
      `HEALTHCHRON_SESSION_IDLE_MINUTES must be a positive integer, got "${rawSessionIdleMinutes}"`,
    );
  }

  const rawSessionAbsoluteHours = env.HEALTHCHRON_SESSION_ABSOLUTE_HOURS?.trim() || "12";
  const sessionAbsoluteHours = Number(rawSessionAbsoluteHours);
  if (!Number.isInteger(sessionAbsoluteHours) || sessionAbsoluteHours < 1) {
    problems.push(
      `HEALTHCHRON_SESSION_ABSOLUTE_HOURS must be a positive integer, got "${rawSessionAbsoluteHours}"`,
    );
  }

  // Rate-Limiting-Schwellwerte (HC-03.5, Auftrag Abschnitt 4.1). Konfigurierbar
  // statt hartkodiert, gleiches Muster wie die Sitzungsdauern oben; Defaults
  // entsprechen exakt den vorgegebenen Werten (5/15 Konto, 20/15 Quelle).
  const rawRateLimitUserMaxFailures = env.HEALTHCHRON_RATE_LIMIT_USER_MAX_FAILURES?.trim() || "5";
  const rateLimitUserMaxFailures = Number(rawRateLimitUserMaxFailures);
  if (!Number.isInteger(rateLimitUserMaxFailures) || rateLimitUserMaxFailures < 1) {
    problems.push(
      `HEALTHCHRON_RATE_LIMIT_USER_MAX_FAILURES must be a positive integer, got "${rawRateLimitUserMaxFailures}"`,
    );
  }

  const rawRateLimitUserWindowMinutes =
    env.HEALTHCHRON_RATE_LIMIT_USER_WINDOW_MINUTES?.trim() || "15";
  const rateLimitUserWindowMinutes = Number(rawRateLimitUserWindowMinutes);
  if (!Number.isInteger(rateLimitUserWindowMinutes) || rateLimitUserWindowMinutes < 1) {
    problems.push(
      `HEALTHCHRON_RATE_LIMIT_USER_WINDOW_MINUTES must be a positive integer, got "${rawRateLimitUserWindowMinutes}"`,
    );
  }

  const rawRateLimitSourceMaxAttempts =
    env.HEALTHCHRON_RATE_LIMIT_SOURCE_MAX_ATTEMPTS?.trim() || "20";
  const rateLimitSourceMaxAttempts = Number(rawRateLimitSourceMaxAttempts);
  if (!Number.isInteger(rateLimitSourceMaxAttempts) || rateLimitSourceMaxAttempts < 1) {
    problems.push(
      `HEALTHCHRON_RATE_LIMIT_SOURCE_MAX_ATTEMPTS must be a positive integer, got "${rawRateLimitSourceMaxAttempts}"`,
    );
  }

  const rawRateLimitSourceWindowMinutes =
    env.HEALTHCHRON_RATE_LIMIT_SOURCE_WINDOW_MINUTES?.trim() || "15";
  const rateLimitSourceWindowMinutes = Number(rawRateLimitSourceWindowMinutes);
  if (!Number.isInteger(rateLimitSourceWindowMinutes) || rateLimitSourceWindowMinutes < 1) {
    problems.push(
      `HEALTHCHRON_RATE_LIMIT_SOURCE_WINDOW_MINUTES must be a positive integer, got "${rawRateLimitSourceWindowMinutes}"`,
    );
  }

  // `trust proxy` (HC-03.5, Auftrag Abschnitt 4.2, docs/RISIKEN.md Risiko 34).
  // Sicherheitskritisch: strikt validiert, niemals ein pauschales "vertraue
  // allem" zulassen. Erlaubt: "false" (Default), eine positive Ganzzahl als
  // Hop-Anzahl, ein Express-Preset-Name, oder eine kommagetrennte Liste
  // konkreter IPv4-/IPv6-Adressen bzw. CIDR-Bereiche. "true" wird explizit
  // abgelehnt (siehe AppConfig-Kommentar).
  const TRUST_PROXY_PRESETS = ["loopback", "linklocal", "uniquelocal"] as const;
  const IPV4_OR_CIDR = /^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/;
  const IPV6_OR_CIDR = /^[0-9a-fA-F:]+(\/\d{1,3})?$/;

  const rawTrustProxy = env.HEALTHCHRON_TRUST_PROXY?.trim() || "false";
  let trustProxy: boolean | number | string = false;
  if (rawTrustProxy === "false") {
    trustProxy = false;
  } else if (rawTrustProxy === "true") {
    problems.push(
      'HEALTHCHRON_TRUST_PROXY must not be "true" (blanket proxy trust is not allowed) — ' +
        'use a hop count, "loopback"/"linklocal"/"uniquelocal", or an explicit comma-separated address/CIDR list',
    );
  } else if (/^\d+$/.test(rawTrustProxy)) {
    trustProxy = Number(rawTrustProxy);
  } else if ((TRUST_PROXY_PRESETS as readonly string[]).includes(rawTrustProxy)) {
    trustProxy = rawTrustProxy;
  } else {
    const entries = rawTrustProxy.split(",").map((entry) => entry.trim());
    const allValid =
      entries.length > 0 &&
      entries.every((entry) => IPV4_OR_CIDR.test(entry) || IPV6_OR_CIDR.test(entry));
    if (allValid) {
      trustProxy = rawTrustProxy;
    } else {
      problems.push(
        `HEALTHCHRON_TRUST_PROXY must be "false", a positive integer, one of ${TRUST_PROXY_PRESETS.join(
          "/",
        )}, or a comma-separated list of IP addresses/CIDR ranges, got "${rawTrustProxy}"`,
      );
    }
  }

  if (problems.length > 0) {
    throw new ConfigValidationError(problems);
  }

  return {
    nodeEnv: rawNodeEnv as NodeEnv,
    port,
    host,
    databasePath,
    logLevel: rawLogLevel as LogLevel,
    sessionIdleMinutes,
    sessionAbsoluteHours,
    rateLimitUserMaxFailures,
    rateLimitUserWindowMinutes,
    rateLimitSourceMaxAttempts,
    rateLimitSourceWindowMinutes,
    trustProxy,
  };
}
