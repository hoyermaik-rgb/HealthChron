import { describe, it, expect } from "vitest";
import {
  ConflictError,
  DatabaseFailureError,
  NotFoundError,
  ReferenceInUseError,
  ValidationError,
  mapDatabaseError,
} from "../../../src/modules/masterData/domain/errors";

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

  it("maps SQLITE_CONSTRAINT_FOREIGNKEY to ReferenceInUseError", () => {
    const mapped = mapDatabaseError(sqliteError("SQLITE_CONSTRAINT_FOREIGNKEY"), "test");
    expect(mapped).toBeInstanceOf(ReferenceInUseError);
    expect(mapped.code).toBe("reference_in_use");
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

  it("passes already-mapped RepositoryError instances through unchanged", () => {
    const original = new NotFoundError("Doctor", "abc-123");
    const mapped = mapDatabaseError(original, "test");
    expect(mapped).toBe(original);
  });

  it("never includes the raw SQLite message as the mapped message", () => {
    const raw = sqliteError("SQLITE_CONSTRAINT_UNIQUE") as Error;
    const mapped = mapDatabaseError(raw, "AddressRepository.create");
    expect(mapped.message).not.toContain(raw.message);
    expect(mapped.cause).toBe(raw);
  });
});
