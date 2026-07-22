import type { LogLevel } from "../config/index";

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

export interface Logger {
  debug(message: string, fields?: Record<string, unknown>): void;
  info(message: string, fields?: Record<string, unknown>): void;
  warn(message: string, fields?: Record<string, unknown>): void;
  error(message: string, fields?: Record<string, unknown>): void;
}

/**
 * Minimal structured (JSON-line) logger with level filtering.
 *
 * Callers must never pass health data, secrets, full request bodies, or database
 * paths in `fields` — see docs/SICHERHEIT.md. This logger does not scrub input,
 * it only formats and filters by level.
 */
export function createLogger(level: LogLevel): Logger {
  const threshold = LEVEL_ORDER[level];

  function write(entryLevel: LogLevel, message: string, fields?: Record<string, unknown>): void {
    if (LEVEL_ORDER[entryLevel] < threshold) {
      return;
    }
    const entry = {
      timestamp: new Date().toISOString(),
      level: entryLevel,
      message,
      ...(fields ?? {}),
    };
    const line = JSON.stringify(entry);
    if (entryLevel === "error") {
      console.error(line);
    } else {
      console.log(line);
    }
  }

  return {
    debug: (message, fields) => write("debug", message, fields),
    info: (message, fields) => write("info", message, fields),
    warn: (message, fields) => write("warn", message, fields),
    error: (message, fields) => write("error", message, fields),
  };
}
