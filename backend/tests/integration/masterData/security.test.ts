import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, afterEach } from "vitest";
import { createMigratedTestDatabase } from "../helpers/testDatabase";
import { AddressRepository } from "../../../src/modules/masterData/repositories/addressRepository";
import { DoctorRepository } from "../../../src/modules/masterData/repositories/doctorRepository";
import { FacilityRepository } from "../../../src/modules/masterData/repositories/facilityRepository";

const BACKEND_SRC = path.join(__dirname, "..", "..", "..", "src");
const FRONTEND_SRC = path.join(__dirname, "..", "..", "..", "..", "frontend", "src");
const APP_TS = path.join(BACKEND_SRC, "app.ts");

/**
 * Sicherheits- und Architekturtests für HC-02.4 (Auftrag Abschnitt 19).
 * Rein strukturelle Prüfungen (keine neuen HTTP-Endpunkte, kein
 * Frontend-Zugriff auf die Datenbankschicht) plus ein Laufzeit-Test der
 * `foreign_keys`-Pragma. Testet ausdrücklich keine API oder Oberfläche, da
 * beide für HC-02.4 nicht existieren.
 */
describe("HC-02.4 security and architecture", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  it("does not register any HTTP routes for master data in app.ts", () => {
    const appSource = fs.readFileSync(APP_TS, "utf-8");
    expect(appSource).not.toMatch(/masterData/i);
    expect(appSource).not.toMatch(/\/api\/(doctors|facilities|specialties|addresses)/i);
  });

  it("does not add any new API route files under backend/src/api", () => {
    const apiDir = path.join(BACKEND_SRC, "api");
    const files = fs.readdirSync(apiDir);
    expect(files.sort()).toEqual(["auth.ts", "config.ts", "health.ts", "version.ts"]);
  });

  it("keeps all master data Drizzle access inside the modules/masterData directory", () => {
    const outsideFiles = collectTsFiles(BACKEND_SRC).filter(
      (file) => !file.includes(`${path.sep}modules${path.sep}masterData${path.sep}`),
    );

    for (const file of outsideFiles) {
      const source = fs.readFileSync(file, "utf-8");
      expect(
        /from ["']\.\.\/modules\/masterData|from ["'].*modules\/masterData\/repositories/i.test(
          source,
        ),
        `unexpected reference to masterData repositories in ${file}`,
      ).toBe(false);
    }
  });

  it("no frontend source file references the backend database or masterData modules", () => {
    if (!fs.existsSync(FRONTEND_SRC)) {
      return;
    }
    const frontendFiles = collectTsFiles(FRONTEND_SRC);
    for (const file of frontendFiles) {
      const source = fs.readFileSync(file, "utf-8");
      expect(source, `unexpected backend/database import in ${file}`).not.toMatch(
        /from ["'].*(backend\/src\/database|modules\/masterData)/,
      );
      expect(source, `unexpected direct better-sqlite3 usage in ${file}`).not.toMatch(
        /better-sqlite3/,
      );
    }
  });

  it("has the foreign_keys pragma enabled on a fresh test database used by the repositories", () => {
    handle = createMigratedTestDatabase();
    expect(Boolean(handle.sqlite.pragma("foreign_keys", { simple: true }))).toBe(true);
  });

  it("never includes full field contents (e.g. notes) in a repository error message", () => {
    handle = createMigratedTestDatabase();
    const secret = "Vertrauliche organisatorische Notiz, die nicht im Fehler auftauchen darf";
    try {
      new DoctorRepository(handle.db).create({
        firstName: "   ",
        lastName: "Muster",
        notes: secret,
      });
      expect.unreachable("expected create to throw");
    } catch (error) {
      expect((error as Error).message).not.toContain(secret);
    }
  });

  it("never includes address contents in a ReferenceInUseError message", () => {
    handle = createMigratedTestDatabase();
    const facility = new FacilityRepository(handle.db).createWithAddress({
      facility: { name: "Praxis am Markt", facilityType: "arztpraxis" },
      address: {
        street: "Geheimstraße",
        houseNumber: "1",
        postalCode: "10115",
        city: "Berlin",
        countryCode: "DE",
      },
    });

    try {
      new AddressRepository(handle.db).deleteIfUnused(facility.addressId!);
      expect.unreachable("expected deleteIfUnused to throw");
    } catch (error) {
      expect((error as Error).message).not.toContain("Geheimstraße");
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
