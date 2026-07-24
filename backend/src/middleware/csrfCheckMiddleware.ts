import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { AppDb } from "../database/connection";
import { verifyCsrfToken } from "../modules/auth/domain/csrfVerification";
import { CsrfValidationError } from "../modules/auth/domain/errors";
import { SessionRepository } from "../modules/auth/repositories/sessionRepository";
import type { AuthenticatedRequest } from "./sessionCheckMiddleware";

export interface CsrfCheckDependencies {
  db: AppDb;
}

const CSRF_HEADER_NAME = "x-csrf-token";

/**
 * CSRF-Prüfungs-Middleware (HC-03.5, docs/specs/Authentifizierung.md,
 * "CSRF-Strategie"). Muss NACH `sessionCheckMiddleware` eingehängt werden —
 * braucht `(req as AuthenticatedRequest).auth.sessionId`, das erst dort
 * gesetzt wird. Fehlendes, doppelt gesendetes, oder falsches Token werfen
 * denselben `CsrfValidationError` (siehe dort, "beide Ursachen werfen
 * denselben Fehler").
 */
export function createCsrfCheckMiddleware(deps: CsrfCheckDependencies): RequestHandler {
  const sessionRepository = new SessionRepository(deps.db);

  return function csrfCheckMiddleware(req: Request, _res: Response, next: NextFunction): void {
    const header = req.headers[CSRF_HEADER_NAME];
    const providedToken = Array.isArray(header) ? undefined : header;

    if (!providedToken) {
      next(new CsrfValidationError("CSRF token missing"));
      return;
    }

    const { auth } = req as AuthenticatedRequest;

    // Verteidigungslinie gegen künftige Verdrahtungsfehler: Diese Middleware
    // setzt voraus, dass `sessionCheckMiddleware` bereits gelaufen ist und
    // `req.auth` gesetzt hat. Beide bestehenden Aufrufstellen (`auth.ts`,
    // logout/logout-all) halten diese Reihenfolge korrekt ein, sodass dieser
    // Zweig heute unerreichbar ist — ohne ihn würde ein versehentlich falsch
    // eingehängter künftiger Aufruf mit einer unkontrollierten Exception
    // (500) statt einem sauberen, sicher-standardmäßig ablehnenden 403
    // enden.
    if (!auth) {
      next(new CsrfValidationError("No authenticated session for CSRF check"));
      return;
    }

    const storedHash = sessionRepository.getCsrfTokenHash(auth.sessionId);

    // Sollte praktisch nie eintreten (die Sitzung wurde bereits durch
    // sessionCheckMiddleware als gültig bestätigt), defensiv trotzdem
    // behandelt statt eine Exception durchschlagen zu lassen.
    if (!storedHash || !verifyCsrfToken(providedToken, storedHash)) {
      next(new CsrfValidationError("CSRF token invalid"));
      return;
    }

    next();
  };
}
