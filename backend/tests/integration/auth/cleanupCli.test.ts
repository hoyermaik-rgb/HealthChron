import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { openDatabase } from "../../../src/database/connection";
import { runMigrations } from "../../../src/database/migrate";
import { loginAttempts, sessions, users } from "../../../src/database/schema";
import { generateId } from "../../../src/services/id";
import { nowIso } from "../../../src/services/time";

/**
 * Spawnt die tatsächliche Bereinigungs-CLI als eigenständigen Prozess
 * (gleiches Muster wie `cli.test.ts` für setup/reset), um den
 * nichtinteraktiven Umgebungsvariablen-Pfad end-to-end zu prüfen.
 */

const REPO_ROOT = path.join(__dirname, "..", "..", "..", "..");
const TSX_BIN = path.join(REPO_ROOT, "node_modules", ".bin", "tsx");
const CLEANUP_CLI = path.join(__dirname, "..", "..", "..", "src/modules/auth/cli/cleanupCli.ts");

const SYNTHETIC_HASH = "$argon2id$TEST_ONLY_NOT_A_REAL_HASH";

interface CliResult {
  status: number;
  stdout: string;
  stderr: string;
}

function runCli(dbPath: string, extraEnv: Record<string, string>): CliResult {
  try {
    const stdout = execFileSync(TSX_BIN, [CLEANUP_CLI], {
      encoding: "utf8",
      env: { ...process.env, HEALTHCHRON_DATABASE_PATH: dbPath, ...extraEnv },
    });
    return { status: 0, stdout, stderr: "" };
  } catch (error) {
    const execError = error as { status: number | null; stdout: string; stderr: string };
    return { status: execError.status ?? 1, stdout: execError.stdout, stderr: execError.stderr };
  }
}

describe("auth cleanup CLI (non-interactive env-var mode)", () => {
  let dbPath: string;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `healthchron-cleanup-cli-test-${randomUUID()}.db`);
    const handle = openDatabase(dbPath);
    runMigrations(handle.db);

    const now = nowIso();
    const userId = generateId();
    handle.db
      .insert(users)
      .values({
        id: userId,
        username: "maik",
        usernameNormalized: "maik",
        passwordHash: SYNTHETIC_HASH,
        active: true,
        createdAt: now,
        updatedAt: now,
        passwordChangedAt: now,
      })
      .run();

    const longAgo = new Date(Date.now() - 60 * 24 * 60 * 60_000).toISOString();
    const longAgoPlus1Min = new Date(Date.parse(longAgo) + 60_000).toISOString();
    const longAgoPlus2Min = new Date(Date.parse(longAgo) + 120_000).toISOString();

    // Alter, fehlgeschlagener Login-Versuch — sollte gelöscht werden.
    handle.db
      .insert(loginAttempts)
      .values({
        id: generateId(),
        usernameFingerprint: "fp-old",
        sourceFingerprint: "fp-old-source",
        attemptedAt: longAgo,
        succeeded: false,
      })
      .run();

    // Frischer Login-Versuch — sollte erhalten bleiben.
    handle.db
      .insert(loginAttempts)
      .values({
        id: generateId(),
        usernameFingerprint: "fp-fresh",
        sourceFingerprint: "fp-fresh-source",
        attemptedAt: now,
        succeeded: false,
      })
      .run();

    // Alte, widerrufene Sitzung — sollte gelöscht werden.
    handle.db
      .insert(sessions)
      .values({
        id: generateId(),
        userId,
        sessionTokenHash: "hash-old-revoked",
        csrfTokenHash: "csrf-old-revoked",
        createdAt: longAgo,
        lastSeenAt: longAgo,
        idleExpiresAt: longAgoPlus1Min,
        absoluteExpiresAt: longAgoPlus2Min,
        revokedAt: longAgoPlus1Min,
      })
      .run();

    // Aktive Sitzung — sollte erhalten bleiben.
    const future = new Date(Date.now() + 60 * 60_000).toISOString();
    handle.db
      .insert(sessions)
      .values({
        id: generateId(),
        userId,
        sessionTokenHash: "hash-active",
        csrfTokenHash: "csrf-active",
        createdAt: now,
        lastSeenAt: now,
        idleExpiresAt: future,
        absoluteExpiresAt: future,
        revokedAt: null,
      })
      .run();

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

  it("removes old login attempts and old revoked/expired sessions, keeps fresh/active ones, and exits 0", () => {
    const result = runCli(dbPath, { HEALTHCHRON_CLEANUP_RETENTION_DAYS: "30" });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("removed 1 login attempt(s) and 1 session(s)");

    const handle = openDatabase(dbPath);
    const remainingAttempts = handle.sqlite
      .prepare("SELECT username_fingerprint as usernameFingerprint FROM login_attempts")
      .all() as { usernameFingerprint: string }[];
    expect(remainingAttempts.map((row) => row.usernameFingerprint)).toEqual(["fp-fresh"]);

    const remainingSessions = handle.sqlite
      .prepare("SELECT session_token_hash as sessionTokenHash FROM sessions")
      .all() as { sessionTokenHash: string }[];
    expect(remainingSessions.map((row) => row.sessionTokenHash)).toEqual(["hash-active"]);
    handle.close();
  });

  it("applies a custom retention period from HEALTHCHRON_CLEANUP_RETENTION_DAYS", () => {
    // Bei einer Aufbewahrungsfrist von 90 Tagen liegt der 60 Tage alte
    // Datensatz noch innerhalb der Frist und bleibt erhalten.
    const result = runCli(dbPath, { HEALTHCHRON_CLEANUP_RETENTION_DAYS: "90" });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("removed 0 login attempt(s) and 0 session(s)");
  });

  it("defaults to a 30-day retention period when the env var is unset", () => {
    const result = runCli(dbPath, {});

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("removed 1 login attempt(s) and 1 session(s)");
  });

  it("exits 1 with a clear message for a non-positive retention period", () => {
    const result = runCli(dbPath, { HEALTHCHRON_CLEANUP_RETENTION_DAYS: "0" });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("must be a positive integer");
  });

  it("never logs fingerprints or hashes, only counts", () => {
    const result = runCli(dbPath, { HEALTHCHRON_CLEANUP_RETENTION_DAYS: "30" });

    expect(result.stdout).not.toContain("fp-old");
    expect(result.stdout).not.toContain("hash-old-revoked");
    expect(result.stderr).not.toContain("fp-old");
    expect(result.stderr).not.toContain("hash-old-revoked");
  });
});
