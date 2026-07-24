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
  };
}
