import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, afterEach } from "vitest";
import { createMigratedTestDatabase } from "../helpers/testDatabase";
import { setupInitialUser } from "../../../src/modules/auth/authService";
import { login } from "../../../src/modules/auth/loginService";

const BACKEND_SRC = path.join(__dirname, "..", "..", "..", "src");
const FRONTEND_SRC = path.join(__dirname, "..", "..", "..", "..", "frontend", "src");
const APP_TS = path.join(BACKEND_SRC, "app.ts");
const SESSION_CHECK_MIDDLEWARE = path.join(BACKEND_SRC, "middleware", "sessionCheckMiddleware.ts");
const CSRF_CHECK_MIDDLEWARE = path.join(BACKEND_SRC, "middleware", "csrfCheckMiddleware.ts");
const ORIGIN_CHECK_MIDDLEWARE = path.join(BACKEND_SRC, "middleware", "originCheckMiddleware.ts");
const AUTH_ROUTER = path.join(BACKEND_SRC, "api", "auth.ts");
const LOGIN_ATTEMPT_REPOSITORY = path.join(
  BACKEND_SRC,
  "modules",
  "auth",
  "repositories",
  "loginAttemptRepository.ts",
);

/**
 * Sicherheits- und Architekturtests, seit HC-03.5 um CSRF-/Rate-Limit-/
 * Header-Grenzen erweitert (Nachfolger der HC-03.3-/HC-03.4-Versionen dieser
 * Datei). HC-03.3 zog die Grenze "keine Login-API, keine Middleware, keine
 * Session-Cookies, kein CSRF-Code"; HC-03.4 überschritt diese Grenze
 * absichtlich (Login/Logout/Session); HC-03.5 überschreitet nun ihrerseits
 * die HC-03.4-Grenze "kein CSRF-*Verifikations*-Code, keine Rate-Limit-
 * Lesezugriffe" — ebenfalls absichtlich, das war der jeweilige Auftrag.
 * Diese Datei prüft weiterhin: Session-/CSRF-Tokens ausschließlich als Hash
 * gespeichert, kein Klartext-Passwort in Logs, gekapselter Datenbankzugriff
 * (mit den bewusst zugelassenen Ausnahmen), sowie die für HC-03.5 tatsächlich
 * noch gültige Abgrenzung: kein dauerhaftes Sperren einzelner Konten/Quellen.
 *
 * Die Prüfung "keine neuen Dateien unter backend/src/api" ist bewusst NICHT
 * hier dupliziert: `tests/integration/masterData/security.test.ts` deckt
 * bereits eine korrigierte Version dieser exakten Prüfung ab (inklusive
 * `auth.ts`), eine zweite Kopie derselben Aussage in dieser Datei wäre
 * redundant.
 */
describe("HC-03.4 security and architecture", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  it("app.ts registers exactly the four expected routers", () => {
    const appSource = fs.readFileSync(APP_TS, "utf-8");
    const routerCreateCalls = new Set(appSource.match(/create\w+Router/g) ?? []);
    expect(routerCreateCalls).toEqual(
      new Set([
        "createHealthRouter",
        "createVersionRouter",
        "createConfigRouter",
        "createAuthRouter",
      ]),
    );
  });

  it("does not add any middleware files under backend/src/middleware beyond the expected five", () => {
    const middlewareDir = path.join(BACKEND_SRC, "middleware");
    const files = fs.readdirSync(middlewareDir);
    expect(files.sort()).toEqual([
      "csrfCheckMiddleware.ts",
      "errorHandler.ts",
      "originCheckMiddleware.ts",
      "securityHeadersMiddleware.ts",
      "sessionCheckMiddleware.ts",
    ]);
  });

  it("keeps all auth Drizzle access inside modules/auth, except the four designated call sites", () => {
    const outsideFiles = collectTsFiles(BACKEND_SRC).filter(
      (file) =>
        !file.includes(`${path.sep}modules${path.sep}auth${path.sep}`) &&
        file !== SESSION_CHECK_MIDDLEWARE &&
        file !== CSRF_CHECK_MIDDLEWARE &&
        file !== ORIGIN_CHECK_MIDDLEWARE &&
        file !== AUTH_ROUTER,
    );

    for (const file of outsideFiles) {
      const source = fs.readFileSync(file, "utf-8");
      expect(
        /from ["']\.\.\/modules\/auth|from ["'].*modules\/auth\/repositories/i.test(source),
        `unexpected reference to auth repositories in ${file}`,
      ).toBe(false);
    }
  });

  it("no source file outside modules/auth imports the argon2 package", () => {
    const outsideFiles = collectTsFiles(BACKEND_SRC).filter(
      (file) => !file.includes(`${path.sep}modules${path.sep}auth${path.sep}`),
    );
    for (const file of outsideFiles) {
      const source = fs.readFileSync(file, "utf-8");
      expect(source, `unexpected argon2 import in ${file}`).not.toMatch(/from ["']argon2["']/);
    }
  });

  it("no frontend source file references argon2, the backend database, or the auth module", () => {
    if (!fs.existsSync(FRONTEND_SRC)) {
      return;
    }
    const frontendFiles = collectTsFiles(FRONTEND_SRC);
    for (const file of frontendFiles) {
      const source = fs.readFileSync(file, "utf-8");
      expect(source, `unexpected argon2 reference in ${file}`).not.toMatch(/argon2/i);
      expect(source, `unexpected backend/database import in ${file}`).not.toMatch(
        /from ["'].*(backend\/src\/database|modules\/auth)/,
      );
    }
  });

  // --- HC-03.5-Scope-Grenzen: was absichtlich noch NICHT existiert ---
  //
  // Die ursprüngliche HC-03.4-Version dieser Datei prüfte hier die Abwesenheit
  // von CSRF-Verifikation und von Rate-Limit-Lesezugriffen — beides ist seit
  // HC-03.5 absichtlich und korrekt implementiert (das war der Auftrag), die
  // beiden Tests unten prüfen daher die für HC-03.5 tatsächlich noch gültige
  // Grenze: kein dauerhaftes Konto-/IP-Sperren (nur zeitfenstergebundenes
  // Rate Limiting, siehe domain/rateLimit.ts), und das exakte, weiterhin
  // reine Lese-/Anhänge-/Aufräum-Interface von LoginAttemptRepository ohne
  // eine Möglichkeit, einzelne Zeilen zu verändern.

  it("does not implement permanent account or source lockout — only time-windowed rate limiting (HC-03.5 scope guard)", () => {
    const authFiles = collectTsFiles(path.join(BACKEND_SRC, "modules", "auth")).filter(
      (file) => !file.endsWith(".test.ts"),
    );
    const middlewareFiles = collectTsFiles(path.join(BACKEND_SRC, "middleware"));

    for (const file of [...authFiles, ...middlewareFiles]) {
      const source = fs.readFileSync(file, "utf-8");
      expect(source, `unexpected permanent lockout/ban logic in ${file}`).not.toMatch(
        /\blockout\b|\bblacklist\b|\bbanned\b|\bban_until\b/i,
      );
    }
  });

  it("LoginAttemptRepository exposes exactly the HC-03.5 read/write/cleanup methods, no update of individual rows", () => {
    const source = fs.readFileSync(LOGIN_ATTEMPT_REPOSITORY, "utf-8");
    const methodNames = [...source.matchAll(/^ {2}(\w+)\(/gm)].map((match) => match[1]);
    expect(methodNames).toEqual([
      "constructor",
      "record",
      "countRecentFailures",
      "countRecentAttempts",
      "deleteOlderThan",
    ]);
  });

  it("never logs the plaintext password anywhere in the login path", () => {
    const filesToCheck = [
      AUTH_ROUTER,
      path.join(BACKEND_SRC, "modules", "auth", "loginService.ts"),
    ];
    for (const file of filesToCheck) {
      const source = fs.readFileSync(file, "utf-8");
      const loggingCalls = source.match(/(console|logger|deps\.logger)\.\w+\([^)]*\)/g) ?? [];
      for (const call of loggingCalls) {
        expect(call, `unexpected password reference in a log call in ${file}`).not.toMatch(
          /password/i,
        );
      }
    }
  });

  it("stores session and CSRF tokens only as hashes, never in plaintext", async () => {
    handle = createMigratedTestDatabase();
    const password = "correct horse battery staple";
    const user = await setupInitialUser(handle.db, { username: "maik", password });
    const result = await login(
      handle.db,
      { username: "maik", password, sourceIp: "127.0.0.1" },
      { idleMinutes: 30, absoluteHours: 12 },
      { userMaxFailures: 5, userWindowMinutes: 15, sourceMaxAttempts: 20, sourceWindowMinutes: 15 },
    );

    const row = handle.sqlite
      .prepare(
        "SELECT session_token_hash as sessionTokenHash, csrf_token_hash as csrfTokenHash FROM sessions WHERE user_id = ?",
      )
      .get(user.id) as { sessionTokenHash: string; csrfTokenHash: string };

    expect(row.sessionTokenHash).not.toBe(result.sessionToken);
    expect(row.csrfTokenHash).not.toBe(result.csrfToken);
    // SHA-256-Hex-Digest: 64 Hex-Zeichen (siehe domain/sessionToken.ts,
    // domain/csrfToken.ts) — ein plausibilisierender Formcheck, kein Ersatz
    // für die dedizierten Unit-Tests dieser Funktionen.
    expect(row.sessionTokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.csrfTokenHash).toMatch(/^[0-9a-f]{64}$/);
  });
});

function collectTsFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) {
    return [];
  }
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTsFiles(fullPath));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}
