import type { NextFunction, Request, Response } from "express";
import { Router } from "express";
import type { LoginRequest, LoginResponse, SessionResponse } from "@healthchron/shared";
import type { AppDependencies } from "../app";
import {
  createSessionCheckMiddleware,
  type AuthenticatedRequest,
} from "../middleware/sessionCheckMiddleware";
import { createCsrfCheckMiddleware } from "../middleware/csrfCheckMiddleware";
import { createOriginCheckMiddleware } from "../middleware/originCheckMiddleware";
import {
  CsrfValidationError,
  InvalidCredentialsError,
  RateLimitedError,
} from "../modules/auth/domain/errors";
import { buildExpiredSessionCookie, buildSessionCookie } from "../modules/auth/domain/cookies";
import { login } from "../modules/auth/loginService";
import { logout, logoutAll } from "../modules/auth/logoutService";
import { UserRepository } from "../modules/auth/repositories/userRepository";

/**
 * Auth-Router (HC-03.4/HC-03.5, docs/specs/Authentifizierung.md). Folgt
 * demselben Router-Factory-Muster wie health.ts/version.ts/config.ts, ist
 * aber der erste Router, der die Datenbank anfasst (siehe app.ts,
 * `AppDependencies.db`) und der erste mit einem POST-Body — daher als
 * einziger Router hier auf geparste JSON-Bodies angewiesen (siehe
 * `app.use(express.json())` in app.ts).
 *
 * Seit HC-03.5: CSRF-Prüfung (zustandsändernde, sitzungsgeschützte Routen),
 * Login-CSRF-Schutz über Origin/Referer (Login selbst hat noch keine
 * Sitzung), Rate Limiting (in `loginService.ts` integriert). Keine
 * Rate-Limiting-/Sperrlogik für logout/logout-all/session — deren
 * Zugangsschutz ist das 256-Bit-Session-Token selbst (siehe
 * HC-03.5-Sicherheitsanalyse).
 */
export function createAuthRouter(deps: AppDependencies): Router {
  const router = Router();
  const requireSession = createSessionCheckMiddleware(deps);
  const requireCsrf = createCsrfCheckMiddleware(deps);
  const requireSameOrigin = createOriginCheckMiddleware();

  router.post("/auth/login", requireSameOrigin, async (req, res, next) => {
    const body = (req.body ?? {}) as Partial<LoginRequest>;
    if (typeof body.username !== "string" || typeof body.password !== "string") {
      res.status(400).json({ error: "invalid_request" });
      return;
    }

    try {
      const result = await login(
        deps.db,
        { username: body.username, password: body.password, sourceIp: req.ip ?? "" },
        {
          idleMinutes: deps.config.sessionIdleMinutes,
          absoluteHours: deps.config.sessionAbsoluteHours,
        },
        {
          userMaxFailures: deps.config.rateLimitUserMaxFailures,
          userWindowMinutes: deps.config.rateLimitUserWindowMinutes,
          sourceMaxAttempts: deps.config.rateLimitSourceMaxAttempts,
          sourceWindowMinutes: deps.config.rateLimitSourceWindowMinutes,
        },
      );

      const cookie = buildSessionCookie(result.sessionToken, {
        nodeEnv: deps.config.nodeEnv,
        maxAgeMs: deps.config.sessionAbsoluteHours * 60 * 60 * 1000,
      });
      res.cookie(cookie.name, cookie.value, cookie.options);

      const responseBody: LoginResponse = {
        user: { id: result.user.id, username: result.user.username },
        csrfToken: result.csrfToken,
      };
      res.status(200).json(responseBody);
    } catch (error) {
      // RateLimitedError und InvalidCredentialsError liefern denselben
      // generischen Response-Body (siehe domain/errors.ts) — unbekannter
      // Anmeldename, falsches Passwort, deaktiviertes Konto und aktive
      // Begrenzung dürfen für den Aufrufer nicht unterscheidbar sein. Nur
      // Statuscode (429 statt 401) und der zusätzliche `Retry-After`-Header
      // unterscheiden sich; welcher der beiden Grenzwerte (Konto/Quelle)
      // ausgelöst hat, wird nirgends preisgegeben.
      if (error instanceof RateLimitedError) {
        res.set("Retry-After", String(error.retryAfterSeconds));
        res.status(429).json({ error: "invalid_credentials" });
        return;
      }
      if (error instanceof InvalidCredentialsError) {
        res.status(401).json({ error: "invalid_credentials" });
        return;
      }
      next(error);
    }
  });

  router.post("/auth/logout", requireSession, requireCsrf, (req, res) => {
    const { auth } = req as AuthenticatedRequest;
    logout(deps.db, auth.sessionId);

    const expired = buildExpiredSessionCookie(deps.config.nodeEnv);
    res.cookie(expired.name, expired.value, expired.options);
    res.status(204).end();
  });

  router.post("/auth/logout-all", requireSession, requireCsrf, (req, res) => {
    const { auth } = req as AuthenticatedRequest;
    logoutAll(deps.db, auth.userId);

    const expired = buildExpiredSessionCookie(deps.config.nodeEnv);
    res.cookie(expired.name, expired.value, expired.options);
    res.status(204).end();
  });

  router.get("/auth/session", requireSession, (req, res) => {
    const { auth } = req as AuthenticatedRequest;
    const user = new UserRepository(deps.db).getById(auth.userId);

    const body: SessionResponse = { user: { id: user.id, username: user.username } };
    res.status(200).json(body);
  });

  // Router-lokaler Fehler-Handler (HC-03.5): fängt ausschließlich
  // `CsrfValidationError` ab (aus `requireCsrf`/`requireSameOrigin`), bevor
  // der Request an den zentralen `middleware/errorHandler.ts` durchgereicht
  // wird — sonst würde ein fehlendes/falsches CSRF-Token als unerwarteter
  // 500er statt eines kontrollierten 403 beantwortet. Express erkennt
  // Error-Handler an der 4-Parameter-Signatur.
  router.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof CsrfValidationError) {
      res.status(403).json({ error: "csrf_validation_failed" });
      return;
    }
    next(err);
  });

  return router;
}
