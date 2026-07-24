import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { describe, it, expect, afterEach } from "vitest";
import request from "supertest";
import { isLoginResponse, isSessionResponse } from "@healthchron/shared";
import { createMigratedTestDatabase } from "../helpers/testDatabase";
import { createApp, type AppDependencies } from "../../../src/app";
import { createLogger } from "../../../src/services/logger";
import type { AppConfig } from "../../../src/config/index";
import { setupInitialUser } from "../../../src/modules/auth/authService";
import { SESSION_COOKIE_NAME, readSessionCookie } from "../../../src/modules/auth/domain/cookies";
import { hashSessionToken } from "../../../src/modules/auth/domain/sessionToken";
import { nowIso } from "../../../src/services/time";

const VALID_PASSWORD = "correct horse battery staple";

function testConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    nodeEnv: "test",
    port: 0,
    host: "127.0.0.1",
    databasePath: ":memory:",
    logLevel: "error",
    sessionIdleMinutes: 30,
    sessionAbsoluteHours: 12,
    rateLimitUserMaxFailures: 5,
    rateLimitUserWindowMinutes: 15,
    rateLimitSourceMaxAttempts: 20,
    rateLimitSourceWindowMinutes: 15,
    trustProxy: false,
    ...overrides,
  };
}

interface TestApp {
  server: Server;
  /** Same-Origin für Login-CSRF-Prüfungen (HC-03.5) — muss zum dynamisch von
   * supertest/Node vergebenen Port des tatsächlich lauschenden Servers passen,
   * sonst würde `requireSameOrigin` jeden Test-Request ablehnen. */
  origin: string;
}

/**
 * Baut die App auf einem echten, lauschenden Server statt supertest die
 * App direkt zu übergeben (HC-03.5): `requireSameOrigin`/`originCheck.ts`
 * vergleicht den `Origin`-Header gegen `req.headers.host`, und dieser Host
 * muss über alle Requests eines Tests hinweg stabil bleiben, um einen
 * gültigen `Origin`-Header vorab konstruieren zu können.
 */
function buildApp(
  handle: ReturnType<typeof createMigratedTestDatabase>,
  overrides: Partial<AppConfig> = {},
): TestApp {
  const deps: AppDependencies = {
    config: testConfig(overrides),
    sqlite: handle.sqlite,
    db: handle.db,
    logger: createLogger("error"),
  };
  const app = createApp(deps);
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  return { server, origin: `http://127.0.0.1:${port}` };
}

function extractSetCookie(headers: Record<string, unknown>): string {
  const setCookie = (headers["set-cookie"] as string[] | undefined) ?? [];
  const cookie = setCookie.find((entry) => entry.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!cookie) {
    throw new Error("expected a session cookie in the response");
  }
  return cookie;
}

function postLogin(testApp: TestApp, body: unknown) {
  return request(testApp.server).post("/api/auth/login").set("Origin", testApp.origin).send(body);
}

function login(testApp: TestApp, username: string, password: string) {
  return postLogin(testApp, { username, password });
}

describe("auth API", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;
  let server: Server | undefined;

  afterEach(() => {
    server?.close();
    server = undefined;
    handle?.cleanup();
    handle = undefined;
  });

  it("POST /api/auth/login succeeds with valid credentials", async () => {
    handle = createMigratedTestDatabase();
    const testApp = buildApp(handle);
    server = testApp.server;
    const user = await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const response = await login(testApp, "maik", VALID_PASSWORD);

    expect(response.status).toBe(200);
    expect(isLoginResponse(response.body)).toBe(true);
    expect(response.body.user.id).toBe(user.id);
    expect(response.body.user.username).toBe(user.username);
    expect(typeof response.body.csrfToken).toBe("string");

    const cookie = extractSetCookie(response.headers);
    expect(cookie).toMatch(/HttpOnly/i);

    const raw = JSON.stringify(response.body);
    expect(raw).not.toMatch(/password/i);
    expect(raw).not.toMatch(/\$argon2id\$/);
  });

  it("POST /api/auth/login returns an identical 401 for wrong password, unknown username, and an inactive user", async () => {
    handle = createMigratedTestDatabase();
    const testApp = buildApp(handle);
    server = testApp.server;
    const user = await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const wrongPassword = await login(testApp, "maik", "wrong password entirely");
    const unknownUsername = await login(testApp, "unknown-user", VALID_PASSWORD);

    handle.sqlite.prepare("UPDATE users SET active = 0 WHERE id = ?").run(user.id);
    const inactiveUser = await login(testApp, "maik", VALID_PASSWORD);

    for (const response of [wrongPassword, unknownUsername, inactiveUser]) {
      expect(response.status).toBe(401);
      expect(response.body).toEqual({ error: "invalid_credentials" });
      expect(response.headers["retry-after"]).toBeUndefined();
    }
  });

  it("POST /api/auth/login returns 400 when username or password is missing", async () => {
    handle = createMigratedTestDatabase();
    const testApp = buildApp(handle);
    server = testApp.server;
    await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const missingPassword = await postLogin(testApp, { username: "maik" });
    const missingUsername = await postLogin(testApp, { password: VALID_PASSWORD });

    expect(missingPassword.status).toBe(400);
    expect(missingUsername.status).toBe(400);
  });

  it("GET /api/auth/session returns 401 without a cookie and 200 with a valid one", async () => {
    handle = createMigratedTestDatabase();
    const testApp = buildApp(handle);
    server = testApp.server;
    const user = await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const withoutCookie = await request(testApp.server).get("/api/auth/session");
    expect(withoutCookie.status).toBe(401);

    const loginResponse = await login(testApp, "maik", VALID_PASSWORD);
    const cookie = extractSetCookie(loginResponse.headers);

    const withCookie = await request(testApp.server).get("/api/auth/session").set("Cookie", cookie);
    expect(withCookie.status).toBe(200);
    expect(isSessionResponse(withCookie.body)).toBe(true);
    expect(withCookie.body.user.id).toBe(user.id);
  });

  it("GET /api/auth/session returns 401 and clears the cookie for a revoked session", async () => {
    handle = createMigratedTestDatabase();
    const testApp = buildApp(handle);
    server = testApp.server;
    await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const loginResponse = await login(testApp, "maik", VALID_PASSWORD);
    const cookie = extractSetCookie(loginResponse.headers);
    const token = readSessionCookie(cookie, "test");

    handle.sqlite
      .prepare("UPDATE sessions SET revoked_at = ? WHERE session_token_hash = ?")
      .run(nowIso(), hashSessionToken(token!));

    const response = await request(testApp.server).get("/api/auth/session").set("Cookie", cookie);
    expect(response.status).toBe(401);

    const clearedCookie = extractSetCookie(response.headers);
    expect(clearedCookie).toMatch(/Max-Age=0/i);
  });

  it("POST /api/auth/logout requires a session and revokes it on success", async () => {
    handle = createMigratedTestDatabase();
    const testApp = buildApp(handle);
    server = testApp.server;
    await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const withoutCookie = await request(testApp.server).post("/api/auth/logout");
    expect(withoutCookie.status).toBe(401);

    const loginResponse = await login(testApp, "maik", VALID_PASSWORD);
    const cookie = extractSetCookie(loginResponse.headers);
    const csrfToken = loginResponse.body.csrfToken as string;

    const logoutResponse = await request(testApp.server)
      .post("/api/auth/logout")
      .set("Cookie", cookie)
      .set("x-csrf-token", csrfToken);
    expect(logoutResponse.status).toBe(204);

    const sessionAfterLogout = await request(testApp.server)
      .get("/api/auth/session")
      .set("Cookie", cookie);
    expect(sessionAfterLogout.status).toBe(401);
  });

  it("POST /api/auth/logout-all revokes every session of the user", async () => {
    handle = createMigratedTestDatabase();
    const testApp = buildApp(handle);
    server = testApp.server;
    await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const login1 = await login(testApp, "maik", VALID_PASSWORD);
    const login2 = await login(testApp, "maik", VALID_PASSWORD);
    const cookie1 = extractSetCookie(login1.headers);
    const cookie2 = extractSetCookie(login2.headers);
    const csrfToken1 = login1.body.csrfToken as string;

    const logoutAllResponse = await request(testApp.server)
      .post("/api/auth/logout-all")
      .set("Cookie", cookie1)
      .set("x-csrf-token", csrfToken1);
    expect(logoutAllResponse.status).toBe(204);

    const session1 = await request(testApp.server).get("/api/auth/session").set("Cookie", cookie1);
    const session2 = await request(testApp.server).get("/api/auth/session").set("Cookie", cookie2);
    expect(session1.status).toBe(401);
    expect(session2.status).toBe(401);
  });

  it("slides the idle expiry forward on GET /api/auth/session", async () => {
    handle = createMigratedTestDatabase();
    const testApp = buildApp(handle);
    server = testApp.server;
    const user = await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const loginResponse = await login(testApp, "maik", VALID_PASSWORD);
    const cookie = extractSetCookie(loginResponse.headers);

    const before = handle.sqlite
      .prepare("SELECT idle_expires_at as idleExpiresAt FROM sessions WHERE user_id = ?")
      .get(user.id) as { idleExpiresAt: string };

    const response = await request(testApp.server).get("/api/auth/session").set("Cookie", cookie);
    expect(response.status).toBe(200);

    const after = handle.sqlite
      .prepare("SELECT idle_expires_at as idleExpiresAt FROM sessions WHERE user_id = ?")
      .get(user.id) as { idleExpiresAt: string };

    expect(after.idleExpiresAt >= before.idleExpiresAt).toBe(true);
  });

  // --- HC-03.5: Login-CSRF-Schutz (Origin/Referer) ---

  describe("Login-CSRF protection on POST /api/auth/login", () => {
    it("rejects a request with neither an Origin nor a Referer header", async () => {
      handle = createMigratedTestDatabase();
      const testApp = buildApp(handle);
      server = testApp.server;
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      const response = await request(testApp.server)
        .post("/api/auth/login")
        .send({ username: "maik", password: VALID_PASSWORD });

      expect(response.status).toBe(403);
      expect(response.body).toEqual({ error: "csrf_validation_failed" });
    });

    it("rejects a request with a cross-origin Origin header, even with valid credentials", async () => {
      handle = createMigratedTestDatabase();
      const testApp = buildApp(handle);
      server = testApp.server;
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      const response = await request(testApp.server)
        .post("/api/auth/login")
        .set("Origin", "http://evil.example")
        .send({ username: "maik", password: VALID_PASSWORD });

      expect(response.status).toBe(403);
      expect(response.body).toEqual({ error: "csrf_validation_failed" });
    });

    it("accepts a same-origin request identified only via Referer when Origin is absent", async () => {
      handle = createMigratedTestDatabase();
      const testApp = buildApp(handle);
      server = testApp.server;
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      const response = await request(testApp.server)
        .post("/api/auth/login")
        .set("Referer", `${testApp.origin}/login`)
        .send({ username: "maik", password: VALID_PASSWORD });

      expect(response.status).toBe(200);
    });
  });

  // --- HC-03.5: Sitzungs-CSRF-Schutz (Header gegen sessions.csrf_token_hash) ---

  describe("CSRF protection on session-bound state-changing routes", () => {
    async function loggedIn(testApp: TestApp): Promise<{ cookie: string; csrfToken: string }> {
      await setupInitialUser((handle as ReturnType<typeof createMigratedTestDatabase>).db, {
        username: "maik",
        password: VALID_PASSWORD,
      });
      const response = await login(testApp, "maik", VALID_PASSWORD);
      return { cookie: extractSetCookie(response.headers), csrfToken: response.body.csrfToken };
    }

    it("rejects POST /api/auth/logout with a missing CSRF token", async () => {
      handle = createMigratedTestDatabase();
      const testApp = buildApp(handle);
      server = testApp.server;
      const { cookie } = await loggedIn(testApp);

      const response = await request(testApp.server).post("/api/auth/logout").set("Cookie", cookie);

      expect(response.status).toBe(403);
      expect(response.body).toEqual({ error: "csrf_validation_failed" });
    });

    it("rejects POST /api/auth/logout with a wrong CSRF token", async () => {
      handle = createMigratedTestDatabase();
      const testApp = buildApp(handle);
      server = testApp.server;
      const { cookie } = await loggedIn(testApp);

      const response = await request(testApp.server)
        .post("/api/auth/logout")
        .set("Cookie", cookie)
        .set("x-csrf-token", "completely-wrong-token");

      expect(response.status).toBe(403);
      expect(response.body).toEqual({ error: "csrf_validation_failed" });
    });

    it("rejects POST /api/auth/logout-all with a missing CSRF token", async () => {
      handle = createMigratedTestDatabase();
      const testApp = buildApp(handle);
      server = testApp.server;
      const { cookie } = await loggedIn(testApp);

      const response = await request(testApp.server)
        .post("/api/auth/logout-all")
        .set("Cookie", cookie);

      expect(response.status).toBe(403);
      expect(response.body).toEqual({ error: "csrf_validation_failed" });
    });

    it("rejects POST /api/auth/logout-all with a wrong CSRF token", async () => {
      handle = createMigratedTestDatabase();
      const testApp = buildApp(handle);
      server = testApp.server;
      const { cookie } = await loggedIn(testApp);

      const response = await request(testApp.server)
        .post("/api/auth/logout-all")
        .set("Cookie", cookie)
        .set("x-csrf-token", "completely-wrong-token");

      expect(response.status).toBe(403);
      expect(response.body).toEqual({ error: "csrf_validation_failed" });
    });

    it("does not reveal whether the session itself is invalid vs. only the CSRF token, for a request with neither a session nor a CSRF token", async () => {
      handle = createMigratedTestDatabase();
      const testApp = buildApp(handle);
      server = testApp.server;

      // Ohne Sitzungs-Cookie greift bereits requireSession (401), bevor
      // requireCsrf überhaupt erreicht wird — das ist die bestehende,
      // unveränderte Reihenfolge aus HC-03.4 und wird hier nur bestätigt.
      const response = await request(testApp.server).post("/api/auth/logout");
      expect(response.status).toBe(401);
    });
  });

  // --- HC-03.5: Rate Limiting ---

  describe("rate limiting on POST /api/auth/login", () => {
    it("returns 429 with a Retry-After header once the per-account failure threshold is reached", async () => {
      handle = createMigratedTestDatabase();
      const testApp = buildApp(handle, {
        rateLimitUserMaxFailures: 2,
        rateLimitUserWindowMinutes: 15,
        rateLimitSourceMaxAttempts: 1000,
        rateLimitSourceWindowMinutes: 15,
      });
      server = testApp.server;
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      await login(testApp, "maik", "wrong password entirely");
      await login(testApp, "maik", "wrong password entirely");

      const response = await login(testApp, "maik", VALID_PASSWORD);

      expect(response.status).toBe(429);
      expect(response.body).toEqual({ error: "invalid_credentials" });
      expect(response.headers["retry-after"]).toBe(String(15 * 60));
    });

    it("returns 429 once the per-source attempt threshold is reached, across different usernames", async () => {
      handle = createMigratedTestDatabase();
      const testApp = buildApp(handle, {
        rateLimitUserMaxFailures: 1000,
        rateLimitUserWindowMinutes: 15,
        rateLimitSourceMaxAttempts: 2,
        rateLimitSourceWindowMinutes: 15,
      });
      server = testApp.server;
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      await login(testApp, "unknown-a", "wrong password entirely");
      await login(testApp, "unknown-b", "wrong password entirely");

      const response = await login(testApp, "maik", VALID_PASSWORD);

      expect(response.status).toBe(429);
      expect(response.body).toEqual({ error: "invalid_credentials" });
    });
  });

  // --- HC-03.5: Sicherheitsheader ---

  describe("security headers", () => {
    it("sets baseline security headers on every response, including error responses", async () => {
      handle = createMigratedTestDatabase();
      const testApp = buildApp(handle);
      server = testApp.server;

      const response = await request(testApp.server).get("/api/auth/session");

      expect(response.headers["x-content-type-options"]).toBe("nosniff");
      expect(response.headers["x-frame-options"]).toBe("DENY");
      expect(response.headers["referrer-policy"]).toBe("no-referrer");
      expect(response.headers["cross-origin-opener-policy"]).toBe("same-origin");
      expect(response.headers["cross-origin-resource-policy"]).toBe("same-origin");
      expect(response.headers["content-security-policy"]).toContain("default-src 'self'");
    });

    it("sets Cache-Control: no-store on /api/auth/* responses", async () => {
      handle = createMigratedTestDatabase();
      const testApp = buildApp(handle);
      server = testApp.server;

      const response = await request(testApp.server).get("/api/auth/session");
      expect(response.headers["cache-control"]).toBe("no-store");
    });

    it("does not set Strict-Transport-Security outside production", async () => {
      handle = createMigratedTestDatabase();
      const testApp = buildApp(handle);
      server = testApp.server;

      const response = await request(testApp.server).get("/api/auth/session");
      expect(response.headers["strict-transport-security"]).toBeUndefined();
    });

    it("sets Strict-Transport-Security in production", async () => {
      handle = createMigratedTestDatabase();
      const testApp = buildApp(handle, { nodeEnv: "production" });
      server = testApp.server;

      const response = await request(testApp.server).get("/api/auth/session");
      expect(response.headers["strict-transport-security"]).toContain("max-age=");
    });
  });

  // --- HC-03.5: __Host--Cookie-Präfix in Produktion ---

  describe("cookie hardening", () => {
    it("uses the unprefixed cookie name outside production", async () => {
      handle = createMigratedTestDatabase();
      const testApp = buildApp(handle);
      server = testApp.server;
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      const response = await login(testApp, "maik", VALID_PASSWORD);
      expect(extractSetCookie(response.headers)).toMatch(/^healthchron_session=/);
    });

    it("uses the __Host- prefixed cookie name in production", async () => {
      handle = createMigratedTestDatabase();
      const testApp = buildApp(handle, { nodeEnv: "production" });
      server = testApp.server;
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      const response = await login(testApp, "maik", VALID_PASSWORD);
      const setCookie = (response.headers["set-cookie"] as string[]).find((entry) =>
        entry.startsWith("__Host-healthchron_session="),
      );
      expect(setCookie).toBeDefined();
      expect(setCookie).toMatch(/Secure/i);
    });
  });

  // --- HC-03.5: Trusted-Proxy-Konfiguration ---

  describe("trust proxy and the source rate-limit fingerprint", () => {
    it("ignores X-Forwarded-For for the source fingerprint when trust proxy is disabled (default)", async () => {
      handle = createMigratedTestDatabase();
      const testApp = buildApp(handle, {
        rateLimitUserMaxFailures: 1000,
        rateLimitUserWindowMinutes: 15,
        rateLimitSourceMaxAttempts: 2,
        rateLimitSourceWindowMinutes: 15,
        trustProxy: false,
      });
      server = testApp.server;
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      await request(testApp.server)
        .post("/api/auth/login")
        .set("Origin", testApp.origin)
        .set("X-Forwarded-For", "203.0.113.1")
        .send({ username: "unknown-a", password: "wrong password entirely" });
      await request(testApp.server)
        .post("/api/auth/login")
        .set("Origin", testApp.origin)
        .set("X-Forwarded-For", "203.0.113.2")
        .send({ username: "unknown-b", password: "wrong password entirely" });

      // Trotz unterschiedlicher X-Forwarded-For-Werte zählt (bei
      // deaktiviertem trust proxy) jeder Versuch gegen dieselbe echte
      // Socket-Adresse — der dritte Versuch wird daher begrenzt.
      const response = await request(testApp.server)
        .post("/api/auth/login")
        .set("Origin", testApp.origin)
        .set("X-Forwarded-For", "203.0.113.3")
        .send({ username: "maik", password: VALID_PASSWORD });

      expect(response.status).toBe(429);
    });

    it("honors X-Forwarded-For for the source fingerprint when trust proxy is configured", async () => {
      handle = createMigratedTestDatabase();
      const testApp = buildApp(handle, {
        rateLimitUserMaxFailures: 1000,
        rateLimitUserWindowMinutes: 15,
        rateLimitSourceMaxAttempts: 2,
        rateLimitSourceWindowMinutes: 15,
        trustProxy: 1,
      });
      server = testApp.server;
      await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

      await request(testApp.server)
        .post("/api/auth/login")
        .set("Origin", testApp.origin)
        .set("X-Forwarded-For", "203.0.113.1")
        .send({ username: "unknown-a", password: "wrong password entirely" });
      await request(testApp.server)
        .post("/api/auth/login")
        .set("Origin", testApp.origin)
        .set("X-Forwarded-For", "203.0.113.2")
        .send({ username: "unknown-b", password: "wrong password entirely" });

      // Jeder Versuch kommt (bei aktiviertem trust proxy = 1) von einer
      // jeweils anderen, über X-Forwarded-For mitgeteilten Quelladresse —
      // keine einzelne Quelle erreicht die Schwelle von zwei Versuchen.
      const response = await request(testApp.server)
        .post("/api/auth/login")
        .set("Origin", testApp.origin)
        .set("X-Forwarded-For", "203.0.113.3")
        .send({ username: "maik", password: VALID_PASSWORD });

      expect(response.status).toBe(200);
    });
  });
});
