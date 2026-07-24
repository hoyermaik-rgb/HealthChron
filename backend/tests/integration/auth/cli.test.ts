import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { openDatabase } from "../../../src/database/connection";
import { runMigrations } from "../../../src/database/migrate";

/**
 * Spawnt die tatsächlichen CLI-Skripte als eigenständige Prozesse (nicht nur
 * die dahinterliegenden Service-Funktionen), um den nichtinteraktiven
 * Umgebungsvariablen-Pfad end-to-end zu prüfen: Exit-Codes und dass
 * Klartextpasswörter niemals in stdout/stderr auftauchen (Auftrag
 * Abschnitt 10, "CLI"). Der interaktive Raw-Mode-Prompt (promptSecret.ts)
 * erfordert ein echtes TTY und wird hier bewusst nicht automatisiert
 * getestet, siehe HC-03.3-Fortschrittsbericht.
 */

const REPO_ROOT = path.join(__dirname, "..", "..", "..", "..");
const TSX_BIN = path.join(REPO_ROOT, "node_modules", ".bin", "tsx");
const SETUP_CLI = path.join(__dirname, "..", "..", "..", "src/modules/auth/cli/setupCli.ts");
const RESET_CLI = path.join(
  __dirname,
  "..",
  "..",
  "..",
  "src/modules/auth/cli/resetPasswordCli.ts",
);

const VALID_PASSWORD = "correct horse battery staple";
const NEW_PASSWORD = "a completely different passphrase";

interface CliResult {
  status: number;
  stdout: string;
  stderr: string;
}

function runCli(scriptPath: string, dbPath: string, extraEnv: Record<string, string>): CliResult {
  try {
    const stdout = execFileSync(TSX_BIN, [scriptPath], {
      encoding: "utf8",
      env: { ...process.env, HEALTHCHRON_DATABASE_PATH: dbPath, ...extraEnv },
    });
    return { status: 0, stdout, stderr: "" };
  } catch (error) {
    const execError = error as { status: number | null; stdout: string; stderr: string };
    return { status: execError.status ?? 1, stdout: execError.stdout, stderr: execError.stderr };
  }
}

describe("auth CLI (non-interactive env-var mode)", () => {
  let dbPath: string;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `healthchron-cli-test-${randomUUID()}.db`);
    const handle = openDatabase(dbPath);
    runMigrations(handle.db);
    handle.close();
  });

  afterEach(() => {
    for (const suffix of ["", "-wal", "-shm", "-journal"]) {
      const file = `${dbPath}${suffix}`;
      if (fs.existsSync(file)) {
        fs.rmSync(file);
      }
    }
  });

  it("creates the initial user and exits 0", () => {
    const result = runCli(SETUP_CLI, dbPath, {
      HEALTHCHRON_SETUP_USERNAME: "maik",
      HEALTHCHRON_SETUP_PASSWORD: VALID_PASSWORD,
    });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("was created successfully");
  });

  it("exits 1 and gives a clear message on a second setup attempt", () => {
    runCli(SETUP_CLI, dbPath, {
      HEALTHCHRON_SETUP_USERNAME: "maik",
      HEALTHCHRON_SETUP_PASSWORD: VALID_PASSWORD,
    });
    const result = runCli(SETUP_CLI, dbPath, {
      HEALTHCHRON_SETUP_USERNAME: "someone-else",
      HEALTHCHRON_SETUP_PASSWORD: NEW_PASSWORD,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("already been set up");
  });

  it("exits 1 with a clear message when only one env var is set", () => {
    const result = runCli(SETUP_CLI, dbPath, { HEALTHCHRON_SETUP_USERNAME: "maik" });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("must be set together");
  });

  it("exits 1 on an invalid password without creating a user", () => {
    const result = runCli(SETUP_CLI, dbPath, {
      HEALTHCHRON_SETUP_USERNAME: "maik",
      HEALTHCHRON_SETUP_PASSWORD: "short",
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("at least");
  });

  it("resets the password for an existing user and exits 0", () => {
    runCli(SETUP_CLI, dbPath, {
      HEALTHCHRON_SETUP_USERNAME: "maik",
      HEALTHCHRON_SETUP_PASSWORD: VALID_PASSWORD,
    });
    const result = runCli(RESET_CLI, dbPath, {
      HEALTHCHRON_RESET_USERNAME: "maik",
      HEALTHCHRON_RESET_PASSWORD: NEW_PASSWORD,
    });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("was reset successfully");
  });

  it("exits 1 with a controlled message when resetting an unknown user", () => {
    const result = runCli(RESET_CLI, dbPath, {
      HEALTHCHRON_RESET_USERNAME: "nobody",
      HEALTHCHRON_RESET_PASSWORD: VALID_PASSWORD,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("no matching user was found");
  });

  it("never prints the plaintext password to stdout or stderr across any of the above invocations", () => {
    const results = [
      runCli(SETUP_CLI, dbPath, {
        HEALTHCHRON_SETUP_USERNAME: "maik",
        HEALTHCHRON_SETUP_PASSWORD: VALID_PASSWORD,
      }),
      runCli(SETUP_CLI, dbPath, {
        HEALTHCHRON_SETUP_USERNAME: "maik",
        HEALTHCHRON_SETUP_PASSWORD: VALID_PASSWORD,
      }),
      runCli(RESET_CLI, dbPath, {
        HEALTHCHRON_RESET_USERNAME: "maik",
        HEALTHCHRON_RESET_PASSWORD: NEW_PASSWORD,
      }),
      runCli(RESET_CLI, dbPath, {
        HEALTHCHRON_RESET_USERNAME: "maik",
        HEALTHCHRON_RESET_PASSWORD: "short",
      }),
    ];

    for (const result of results) {
      expect(result.stdout).not.toContain(VALID_PASSWORD);
      expect(result.stdout).not.toContain(NEW_PASSWORD);
      expect(result.stderr).not.toContain(VALID_PASSWORD);
      expect(result.stderr).not.toContain(NEW_PASSWORD);
      expect(result.stdout).not.toContain("argon2id");
      expect(result.stderr).not.toContain("argon2id");
    }
  });
});
