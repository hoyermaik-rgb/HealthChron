import { Router } from "express";
import type { LoginRequest, LoginResponse, SessionResponse } from "@healthchron/shared";
import type { AppDependencies } from "../app";
import {
  createSessionCheckMiddleware,
  type AuthenticatedRequest,
} from "../middleware/sessionCheckMiddleware";
import { InvalidCredentialsError } from "../modules/auth/domain/errors";
import { buildExpiredSessionCookie, buildSessionCookie } from "../modules/auth/domain/cookies";
import { login } from "../modules/auth/loginService";
import { logout, logoutAll } from "../modules/auth/logoutService";
import { UserRepository } from "../modules/auth/repositories/userRepository";

/**
 * Auth-Router (HC-03.4, docs/specs/Authentifizierung.md). Folgt demselben
 * Router-Factory-Muster wie health.ts/version.ts/config.ts, ist aber der
 * erste Router, der die Datenbank anfasst (siehe app.ts, `AppDependencies.db`)
 * und der erste mit einem POST-Body — daher als einziger Router hier auf
 * geparste JSON-Bodies angewiesen (siehe `app.use(express.json())` in app.ts).
 *
 * Keine CSRF-Prüfung und keine Rate-Limiting-/Sperrlogik hier — beides ist
 * HC-03.5-Scope (siehe docs/specs/Authentifizierung.md,
 * "Nicht Bestandteil dieses Schritts").
 */
export function createAuthRouter(deps: AppDependencies): Router {
  const router = Router();
  const requireSession = createSessionCheckMiddleware(deps);

  router.post("/auth/login", async (req, res, next) => {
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
      // InvalidCredentialsError deckt alle drei fachlichen Fehlerursachen ab
      // (unbekannter Anmeldename, falsches Passwort, deaktiviertes Konto) —
      // absichtlich dieselbe generische Antwort für alle drei (siehe
      // loginService.ts). Alles andere ist ein unerwarteter Fehler und geht
      // an den zentralen Error-Handler (middleware/errorHandler.ts).
      if (error instanceof InvalidCredentialsError) {
        res.status(401).json({ error: "invalid_credentials" });
        return;
      }
      next(error);
    }
  });

  router.post("/auth/logout", requireSession, (req, res) => {
    const { auth } = req as AuthenticatedRequest;
    logout(deps.db, auth.sessionId);

    const expired = buildExpiredSessionCookie(deps.config.nodeEnv);
    res.cookie(expired.name, expired.value, expired.options);
    res.status(204).end();
  });

  router.post("/auth/logout-all", requireSession, (req, res) => {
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

  return router;
}
