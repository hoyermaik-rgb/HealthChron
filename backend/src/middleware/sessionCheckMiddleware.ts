import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { AppDb } from "../database/connection";
import type { AppConfig } from "../config/index";
import { buildExpiredSessionCookie, readSessionCookie } from "../modules/auth/domain/cookies";
import { addMinutesIso, capIdleExpiry } from "../modules/auth/domain/sessionExpiry";
import { hashSessionToken } from "../modules/auth/domain/sessionToken";
import { SessionRepository } from "../modules/auth/repositories/sessionRepository";
import { nowIso } from "../services/time";

/**
 * Erweiterung von `Request` um die von dieser Middleware angehängten
 * Auth-Informationen (HC-03.4). Nur nach einem erfolgreichen Durchlauf von
 * `createSessionCheckMiddleware` gesetzt — Routen, die diese Middleware
 * vorschalten, dürfen `(req as AuthenticatedRequest).auth` unbedingt lesen.
 */
export interface AuthenticatedRequest extends Request {
  auth: { userId: string; sessionId: string };
}

export interface SessionCheckDependencies {
  db: AppDb;
  config: Pick<AppConfig, "nodeEnv" | "sessionIdleMinutes">;
}

/**
 * Sitzungsprüfungs-Middleware (HC-03.4, docs/specs/Authentifizierung.md,
 * Abschnitt "Sitzungsmodell (Konzept)"). Ein fehlendes Cookie, ein
 * ungültiges/abgelaufenes/widerrufenes Token und eine Sitzung eines
 * inzwischen deaktivierten Benutzers führen bewusst zur exakt gleichen
 * Antwort (401 + Cookie löschen) — keine dieser Ursachen darf über das
 * Antwortverhalten nach außen unterscheidbar sein (siehe Kommentar zu
 * `SessionRepository.findValidByTokenHash`).
 *
 * Bei gültiger Sitzung: gleitendes Idle-Fenster verlängern (nie über den
 * absoluten Ablauf hinaus, siehe `capIdleExpiry`) und Auth-Informationen an
 * `req` anhängen, bevor an die eigentliche Route weitergereicht wird.
 */
export function createSessionCheckMiddleware(deps: SessionCheckDependencies): RequestHandler {
  const sessionRepository = new SessionRepository(deps.db);

  return function sessionCheckMiddleware(req: Request, res: Response, next: NextFunction): void {
    const token = readSessionCookie(req.headers.cookie, deps.config.nodeEnv);
    const now = nowIso();
    const lookup = token
      ? sessionRepository.findValidByTokenHash(hashSessionToken(token), now)
      : undefined;

    if (!lookup) {
      const expired = buildExpiredSessionCookie(deps.config.nodeEnv);
      res.cookie(expired.name, expired.value, expired.options);
      res.status(401).json({ error: "unauthenticated" });
      return;
    }

    const newIdleExpiresAt = capIdleExpiry(
      addMinutesIso(now, deps.config.sessionIdleMinutes),
      lookup.session.absoluteExpiresAt,
    );
    sessionRepository.touch(lookup.session.id, now, newIdleExpiresAt);

    (req as AuthenticatedRequest).auth = { userId: lookup.userId, sessionId: lookup.session.id };
    next();
  };
}
