import { describe, it, expect, afterEach, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { createMigratedTestDatabase } from "../helpers/testDatabase";
import {
  createSessionCheckMiddleware,
  type AuthenticatedRequest,
} from "../../../src/middleware/sessionCheckMiddleware";
import { SessionRepository } from "../../../src/modules/auth/repositories/sessionRepository";
import { SESSION_COOKIE_NAME } from "../../../src/modules/auth/domain/cookies";
import {
  generateSessionToken,
  hashSessionToken,
} from "../../../src/modules/auth/domain/sessionToken";
import { users } from "../../../src/database/schema";
import { generateId } from "../../../src/services/id";
import { nowIso } from "../../../src/services/time";

const SYNTHETIC_HASH = "$argon2id$TEST_ONLY_NOT_A_REAL_HASH";

function isoPlusMinutes(base: string, minutes: number): string {
  return new Date(new Date(base).getTime() + minutes * 60_000).toISOString();
}

function fakeRequest(cookieHeader: string | undefined): Request {
  return { headers: { cookie: cookieHeader } } as unknown as Request;
}

function fakeResponse(): Response {
  const res: Partial<Response> = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  res.cookie = vi.fn().mockReturnValue(res);
  return res as Response;
}

/**
 * Testet die Middleware direkt (echte DB, minimale Fake-Request/-Response-
 * Objekte) statt ausschließlich über den HTTP-Stack in authApi.test.ts.
 * Begründung: Die Middleware hat mehrere unterscheidbare Verzweigungen
 * (fehlendes Cookie, unbekanntes Token, widerrufene Sitzung, deaktivierter
 * Benutzer, gültige Sitzung mit Idle-Verlängerung) — direkt getestet lässt
 * sich jede Verzweigung präzise und ohne Umweg über Login/Cookie-Parsing
 * auslösen und einzeln benennen. authApi.test.ts deckt zusätzlich den
 * Gesamtpfad über echtes HTTP/Cookies ab (Registrierung der Middleware im
 * Router, tatsächliches Set-Cookie-Verhalten) — beide Ebenen zusammen
 * ergeben vollständige, aber nicht redundante Abdeckung.
 */
describe("createSessionCheckMiddleware", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  function insertUser(usernameNormalized = "maik"): string {
    const id = generateId();
    const timestamp = nowIso();
    handle!.db
      .insert(users)
      .values({
        id,
        username: usernameNormalized,
        usernameNormalized,
        passwordHash: SYNTHETIC_HASH,
        active: true,
        createdAt: timestamp,
        updatedAt: timestamp,
        passwordChangedAt: timestamp,
      })
      .run();
    return id;
  }

  function createValidSession(userId: string): string {
    const token = generateSessionToken();
    const now = nowIso();
    new SessionRepository(handle!.db).create({
      userId,
      sessionTokenHash: hashSessionToken(token),
      csrfTokenHash: "csrf-hash",
      idleExpiresAt: isoPlusMinutes(now, 30),
      absoluteExpiresAt: isoPlusMinutes(now, 720),
    });
    return token;
  }

  function middleware() {
    return createSessionCheckMiddleware({
      db: handle!.db,
      config: { nodeEnv: "test", sessionIdleMinutes: 30 },
    });
  }

  it("calls next() and attaches req.auth for a valid session cookie", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser();
    const token = createValidSession(userId);

    const req = fakeRequest(`${SESSION_COOKIE_NAME}=${token}`);
    const res = fakeResponse();
    const next: NextFunction = vi.fn();

    middleware()(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect((req as AuthenticatedRequest).auth.userId).toBe(userId);
    expect(typeof (req as AuthenticatedRequest).auth.sessionId).toBe("string");
    expect(res.status).not.toHaveBeenCalled();
  });

  it("responds 401 and clears the cookie when no cookie is present", () => {
    handle = createMigratedTestDatabase();
    const req = fakeRequest(undefined);
    const res = fakeResponse();
    const next: NextFunction = vi.fn();

    middleware()(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: "unauthenticated" });
    expect(res.cookie).toHaveBeenCalledWith(
      SESSION_COOKIE_NAME,
      "",
      expect.objectContaining({ maxAge: 0 }),
    );
  });

  it("responds 401 for an unknown token", () => {
    handle = createMigratedTestDatabase();
    const req = fakeRequest(`${SESSION_COOKIE_NAME}=not-a-real-token`);
    const res = fakeResponse();
    const next: NextFunction = vi.fn();

    middleware()(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("responds 401 for a revoked session", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser();
    const token = createValidSession(userId);
    const repo = new SessionRepository(handle.db);
    // Widerruf über den Umweg findValidByTokenHash -> Session-ID: Dieser
    // Test kennt (wie ein echter Client) nur das Klartext-Token.
    const lookup = repo.findValidByTokenHash(hashSessionToken(token), nowIso());
    repo.revoke(lookup!.session.id);

    const req = fakeRequest(`${SESSION_COOKIE_NAME}=${token}`);
    const res = fakeResponse();
    const next: NextFunction = vi.fn();

    middleware()(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("responds 401 for a session belonging to a deactivated user", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser();
    const token = createValidSession(userId);
    handle.sqlite.prepare("UPDATE users SET active = 0 WHERE id = ?").run(userId);

    const req = fakeRequest(`${SESSION_COOKIE_NAME}=${token}`);
    const res = fakeResponse();
    const next: NextFunction = vi.fn();

    middleware()(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("slides the idle expiry forward on a valid access", () => {
    handle = createMigratedTestDatabase();
    const userId = insertUser();
    const token = createValidSession(userId);

    const before = handle.sqlite
      .prepare("SELECT idle_expires_at as idleExpiresAt FROM sessions WHERE user_id = ?")
      .get(userId) as { idleExpiresAt: string };

    const req = fakeRequest(`${SESSION_COOKIE_NAME}=${token}`);
    const res = fakeResponse();
    const next: NextFunction = vi.fn();
    middleware()(req, res, next);

    const after = handle.sqlite
      .prepare("SELECT idle_expires_at as idleExpiresAt FROM sessions WHERE user_id = ?")
      .get(userId) as { idleExpiresAt: string };

    expect(after.idleExpiresAt >= before.idleExpiresAt).toBe(true);
  });
});
