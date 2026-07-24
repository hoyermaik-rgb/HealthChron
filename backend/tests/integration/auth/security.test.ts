import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";

const BACKEND_SRC = path.join(__dirname, "..", "..", "..", "src");
const FRONTEND_SRC = path.join(__dirname, "..", "..", "..", "..", "frontend", "src");
const APP_TS = path.join(BACKEND_SRC, "app.ts");

/**
 * Sicherheits- und Architekturtests für HC-03.3 (Auftrag Abschnitt 13,
 * "Abschlusskontrolle"), analog zu
 * `tests/integration/masterData/security.test.ts` (HC-02.4). Prüft die in
 * `docs/specs/Authentifizierung.md` ("Nicht Bestandteil dieses Schritts")
 * gezogene Grenze: keine Login-API, keine Middleware, keine
 * Session-Cookies, kein CSRF-Code — das alles folgt erst HC-03.4/.5.
 */
describe("HC-03.3 security and architecture", () => {
  it("does not register any HTTP routes for auth in app.ts", () => {
    const appSource = fs.readFileSync(APP_TS, "utf-8");
    expect(appSource).not.toMatch(/modules\/auth/i);
    expect(appSource).not.toMatch(/\/api\/(login|logout|auth|session)/i);
  });

  it("does not add any new API route files under backend/src/api", () => {
    const apiDir = path.join(BACKEND_SRC, "api");
    const files = fs.readdirSync(apiDir);
    expect(files.sort()).toEqual(["config.ts", "health.ts", "version.ts"]);
  });

  it("does not add any middleware files under backend/src/middleware", () => {
    const middlewareDir = path.join(BACKEND_SRC, "middleware");
    const files = fs.readdirSync(middlewareDir);
    expect(files.sort()).toEqual(["errorHandler.ts"]);
  });

  it("keeps all auth Drizzle access inside the modules/auth directory", () => {
    const outsideFiles = collectTsFiles(BACKEND_SRC).filter(
      (file) => !file.includes(`${path.sep}modules${path.sep}auth${path.sep}`),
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

  it("does not implement session cookies, CSRF, or login/logout logic anywhere in the auth module", () => {
    const authFiles = collectTsFiles(path.join(BACKEND_SRC, "modules", "auth")).filter(
      (file) => !file.endsWith(".test.ts"),
    );
    for (const file of authFiles) {
      const source = fs.readFileSync(file, "utf-8");
      expect(source, `unexpected cookie handling in ${file}`).not.toMatch(
        /res\.cookie|set-cookie/i,
      );
      expect(source, `unexpected CSRF implementation in ${file}`).not.toMatch(/csrf/i);
      expect(source, `unexpected session table access in ${file}`).not.toMatch(
        /\bsessions\b|\blogin_attempts\b|\bloginAttempts\b/,
      );
    }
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
