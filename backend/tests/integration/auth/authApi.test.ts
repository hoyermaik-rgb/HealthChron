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
    ...overrides,
  };
}

function buildApp(handle: ReturnType<typeof createMigratedTestDatabase>) {
  const deps: AppDependencies = {
    config: testConfig(),
    sqlite: handle.sqlite,
    db: handle.db,
    logger: createLogger("error"),
  };
  return createApp(deps);
}

function extractSetCookie(headers: Record<string, unknown>): string {
  const setCookie = (headers["set-cookie"] as string[] | undefined) ?? [];
  const cookie = setCookie.find((entry) => entry.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!cookie) {
    throw new Error("expected a session cookie in the response");
  }
  return cookie;
}

describe("auth API", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  it("POST /api/auth/login succeeds with valid credentials", async () => {
    handle = createMigratedTestDatabase();
    const app = buildApp(handle);
    const user = await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const response = await request(app)
      .post("/api/auth/login")
      .send({ username: "maik", password: VALID_PASSWORD });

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
    const app = buildApp(handle);
    const user = await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const wrongPassword = await request(app)
      .post("/api/auth/login")
      .send({ username: "maik", password: "wrong password entirely" });
    const unknownUsername = await request(app)
      .post("/api/auth/login")
      .send({ username: "unknown-user", password: VALID_PASSWORD });

    handle.sqlite.prepare("UPDATE users SET active = 0 WHERE id = ?").run(user.id);
    const inactiveUser = await request(app)
      .post("/api/auth/login")
      .send({ username: "maik", password: VALID_PASSWORD });

    for (const response of [wrongPassword, unknownUsername, inactiveUser]) {
      expect(response.status).toBe(401);
      expect(response.body).toEqual({ error: "invalid_credentials" });
    }
  });

  it("POST /api/auth/login returns 400 when username or password is missing", async () => {
    handle = createMigratedTestDatabase();
    const app = buildApp(handle);
    await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const missingPassword = await request(app).post("/api/auth/login").send({ username: "maik" });
    const missingUsername = await request(app)
      .post("/api/auth/login")
      .send({ password: VALID_PASSWORD });

    expect(missingPassword.status).toBe(400);
    expect(missingUsername.status).toBe(400);
  });

  it("GET /api/auth/session returns 401 without a cookie and 200 with a valid one", async () => {
    handle = createMigratedTestDatabase();
    const app = buildApp(handle);
    const user = await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const withoutCookie = await request(app).get("/api/auth/session");
    expect(withoutCookie.status).toBe(401);

    const loginResponse = await request(app)
      .post("/api/auth/login")
      .send({ username: "maik", password: VALID_PASSWORD });
    const cookie = extractSetCookie(loginResponse.headers);

    const withCookie = await request(app).get("/api/auth/session").set("Cookie", cookie);
    expect(withCookie.status).toBe(200);
    expect(isSessionResponse(withCookie.body)).toBe(true);
    expect(withCookie.body.user.id).toBe(user.id);
  });

  it("GET /api/auth/session returns 401 and clears the cookie for a revoked session", async () => {
    handle = createMigratedTestDatabase();
    const app = buildApp(handle);
    await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const loginResponse = await request(app)
      .post("/api/auth/login")
      .send({ username: "maik", password: VALID_PASSWORD });
    const cookie = extractSetCookie(loginResponse.headers);
    const token = readSessionCookie(cookie);

    handle.sqlite
      .prepare("UPDATE sessions SET revoked_at = ? WHERE session_token_hash = ?")
      .run(nowIso(), hashSessionToken(token!));

    const response = await request(app).get("/api/auth/session").set("Cookie", cookie);
    expect(response.status).toBe(401);

    const clearedCookie = extractSetCookie(response.headers);
    expect(clearedCookie).toMatch(/Max-Age=0/i);
  });

  it("POST /api/auth/logout requires a session and revokes it on success", async () => {
    handle = createMigratedTestDatabase();
    const app = buildApp(handle);
    await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const withoutCookie = await request(app).post("/api/auth/logout");
    expect(withoutCookie.status).toBe(401);

    const loginResponse = await request(app)
      .post("/api/auth/login")
      .send({ username: "maik", password: VALID_PASSWORD });
    const cookie = extractSetCookie(loginResponse.headers);

    const logoutResponse = await request(app).post("/api/auth/logout").set("Cookie", cookie);
    expect(logoutResponse.status).toBe(204);

    const sessionAfterLogout = await request(app).get("/api/auth/session").set("Cookie", cookie);
    expect(sessionAfterLogout.status).toBe(401);
  });

  it("POST /api/auth/logout-all revokes every session of the user", async () => {
    handle = createMigratedTestDatabase();
    const app = buildApp(handle);
    await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const login1 = await request(app)
      .post("/api/auth/login")
      .send({ username: "maik", password: VALID_PASSWORD });
    const login2 = await request(app)
      .post("/api/auth/login")
      .send({ username: "maik", password: VALID_PASSWORD });
    const cookie1 = extractSetCookie(login1.headers);
    const cookie2 = extractSetCookie(login2.headers);

    const logoutAllResponse = await request(app)
      .post("/api/auth/logout-all")
      .set("Cookie", cookie1);
    expect(logoutAllResponse.status).toBe(204);

    const session1 = await request(app).get("/api/auth/session").set("Cookie", cookie1);
    const session2 = await request(app).get("/api/auth/session").set("Cookie", cookie2);
    expect(session1.status).toBe(401);
    expect(session2.status).toBe(401);
  });

  it("slides the idle expiry forward on GET /api/auth/session", async () => {
    handle = createMigratedTestDatabase();
    const app = buildApp(handle);
    const user = await setupInitialUser(handle.db, { username: "maik", password: VALID_PASSWORD });

    const loginResponse = await request(app)
      .post("/api/auth/login")
      .send({ username: "maik", password: VALID_PASSWORD });
    const cookie = extractSetCookie(loginResponse.headers);

    const before = handle.sqlite
      .prepare("SELECT idle_expires_at as idleExpiresAt FROM sessions WHERE user_id = ?")
      .get(user.id) as { idleExpiresAt: string };

    const response = await request(app).get("/api/auth/session").set("Cookie", cookie);
    expect(response.status).toBe(200);

    const after = handle.sqlite
      .prepare("SELECT idle_expires_at as idleExpiresAt FROM sessions WHERE user_id = ?")
      .get(user.id) as { idleExpiresAt: string };

    expect(after.idleExpiresAt >= before.idleExpiresAt).toBe(true);
  });
});
