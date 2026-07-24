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
const AUTH_ROUTER = path.join(BACKEND_SRC, "api", "auth.ts");
const LOGIN_ATTEMPT_REPOSITORY = path.join(
  BACKEND_SRC,
  "modules",
  "auth",
  "repositories",
  "loginAttemptRepository.ts",
);

/**
 * Sicherheits- und Architekturtests für HC-03.4, Nachfolger der
 * ursprünglichen HC-03.3-Version dieser Datei. HC-03.3 zog die Grenze "keine
 * Login-API, keine Middleware, keine Session-Cookies, kein CSRF-Code" — HC-03.4
 * überschreitet diese Grenze absichtlich und korrekt (das war der Auftrag).
 * Diese Datei prüft daher nicht mehr die HC-03.3-Grenze, sondern die für
 * HC-03.4 tatsächlich noch gültige Abgrenzung: kein CSRF-*Verifikations*-Code,
 * keine Rate-Limit-/Sperrlogik, Session-/CSRF-Tokens ausschließlich als Hash
 * gespeichert, kein Klartext-Passwort in Logs, und weiterhin gekapselter
 * Datenbankzugriff (jetzt mit zwei bewusst zugelassenen Ausnahmen).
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

  it("does not add any middleware files under backend/src/middleware beyond the expected two", () => {
    const middlewareDir = path.join(BACKEND_SRC, "middleware");
    const files = fs.readdirSync(middlewareDir);
    expect(files.sort()).toEqual(["errorHandler.ts", "sessionCheckMiddleware.ts"]);
  });

  it("keeps all auth Drizzle access inside modules/auth, except the two designated call sites", () => {
    const outsideFiles = collectTsFiles(BACKEND_SRC).filter(
      (file) =>
        !file.includes(`${path.sep}modules${path.sep}auth${path.sep}`) &&
        file !== SESSION_CHECK_MIDDLEWARE &&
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

  it("does not implement CSRF verification yet (HC-03.5 scope guard)", () => {
    const authFiles = collectTsFiles(path.join(BACKEND_SRC, "modules", "auth")).filter(
      (file) => !file.endsWith(".test.ts"),
    );
    const middlewareFiles = collectTsFiles(path.join(BACKEND_SRC, "middleware"));

    for (const file of [...authFiles, ...middlewareFiles]) {
      const source = fs.readFileSync(file, "utf-8");
      // Bewusst ein Aufruf-/Definitionsmuster (Funktionsname gefolgt von
      // "("), nicht nur der bloße Name: `domain/csrfToken.ts` erwähnt
      // "verifyCsrfToken" absichtlich in einem Kommentar, um genau diese
      // Abwesenheit zu dokumentieren — ein reiner Namens-Grep würde also am
      // eigenen dokumentierenden Kommentar scheitern.
      expect(source, `unexpected CSRF verification in ${file}`).not.toMatch(
        /verifyCsrfToken\s*\(|checkCsrfToken\s*\(/,
      );
    }
  });

  it("LoginAttemptRepository exposes only a write path, no rate-limit query method yet", () => {
    const source = fs.readFileSync(LOGIN_ATTEMPT_REPOSITORY, "utf-8");
    const methodNames = [...source.matchAll(/^ {2}(\w+)\(/gm)].map((match) => match[1]);
    expect(methodNames).toEqual(["constructor", "record"]);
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
