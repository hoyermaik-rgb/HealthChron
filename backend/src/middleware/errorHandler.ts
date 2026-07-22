import type { NextFunction, Request, Response } from "express";
import type { Logger } from "../services/logger";

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: "not_found" });
}

/**
 * Zentraler Fehler-Handler. Gibt bei unerwarteten Fehlern niemals Stacktraces,
 * Fehlermeldungen oder sonstige interne Details an den Client zurück (siehe
 * docs/SICHERHEIT.md) — der Client erhält ausschließlich eine generische
 * Fehlerkennung, das Detail landet ausschließlich im serverseitigen Log.
 */
export function createErrorHandler(logger: Logger) {
  return function errorHandler(
    err: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction,
  ): void {
    logger.error("Unhandled request error", {
      error: err instanceof Error ? err.message : String(err),
    });
    res.status(500).json({ error: "internal_error" });
  };
}
