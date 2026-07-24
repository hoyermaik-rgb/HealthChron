import type { NextFunction, Request, RequestHandler, Response } from "express";
import { isSameOriginRequest } from "../modules/auth/domain/originCheck";
import { CsrfValidationError } from "../modules/auth/domain/errors";

/**
 * Login-CSRF-Schutz (HC-03.5) — schützt `POST /api/auth/login`, OHNE eine
 * Benutzer-Session vorauszusetzen (vor einem erfolgreichen Login existiert
 * noch kein sitzungsgebundenes CSRF-Token). Nutzt `isSameOriginRequest`
 * (`domain/originCheck.ts`). Wirft denselben `CsrfValidationError` wie die
 * Sitzungs-CSRF-Prüfung — für den Client fachlich identisch "CSRF-artig
 * abgelehnt", keine Unterscheidung nötig.
 */
export function createOriginCheckMiddleware(): RequestHandler {
  return function originCheckMiddleware(req: Request, _res: Response, next: NextFunction): void {
    const isSameOrigin = isSameOriginRequest({
      originHeader: req.headers.origin,
      refererHeader: req.headers.referer,
      requestHost: req.headers.host,
    });

    if (!isSameOrigin) {
      next(new CsrfValidationError("Request origin could not be verified"));
      return;
    }

    next();
  };
}
