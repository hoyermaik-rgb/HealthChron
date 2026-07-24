import { describe, it, expect } from "vitest";
import {
  ConflictError,
  DatabaseFailureError,
  NotFoundError,
  ValidationError,
  mapDatabaseError,
} from "../../../src/modules/auth/domain/errors";

function sqliteError(code: string): unknown {
  const error = new Error(`simulated ${code}`);
  (error as Error & { code: string }).code = code;
  return error;
}

describe("mapDatabaseError", () => {
  it("maps SQLITE_CONSTRAINT_UNIQUE to ConflictError", () => {
    const mapped = mapDatabaseError(sqliteError("SQLITE_CONSTRAINT_UNIQUE"), "test");
    expect(mapped).toBeInstanceOf(ConflictError);
    expect(mapped.code).toBe("conflict");
  });

  it("maps SQLITE_CONSTRAINT_FOREIGNKEY to ConflictError", () => {
    const mapped = mapDatabaseError(sqliteError("SQLITE_CONSTRAINT_FOREIGNKEY"), "test");
    expect(mapped).toBeInstanceOf(ConflictError);
    expect(mapped.code).toBe("conflict");
  });

  it("maps SQLITE_CONSTRAINT_CHECK to ValidationError", () => {
    const mapped = mapDatabaseError(sqliteError("SQLITE_CONSTRAINT_CHECK"), "test");
    expect(mapped).toBeInstanceOf(ValidationError);
    expect(mapped.code).toBe("validation");
  });

  it("maps unknown errors to DatabaseFailureError", () => {
    const mapped = mapDatabaseError(new Error("disk I/O error"), "test");
    expect(mapped).toBeInstanceOf(DatabaseFailureError);
    expect(mapped.code).toBe("database_failure");
  });

  it("passes already-mapped AuthError instances through unchanged", () => {
    const original = new NotFoundError('User with id "abc-123" was not found');
    const mapped = mapDatabaseError(original, "test");
    expect(mapped).toBe(original);
  });

  it("never includes the raw SQLite message as the mapped message", () => {
    const raw = sqliteError("SQLITE_CONSTRAINT_UNIQUE") as Error;
    const mapped = mapDatabaseError(raw, "UserRepository.createInitialUser");
    expect(mapped.message).not.toContain(raw.message);
    expect(mapped.cause).toBe(raw);
  });
});
