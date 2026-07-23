/**
 * Kontrollierte Fehlerklassen für die Stammdaten-Datenzugriffsschicht (HC-02.4).
 *
 * Repositories werfen ausschließlich diese Fehler nach außen (nie rohe
 * SQLite-/Drizzle-Fehler, siehe docs/ENTSCHEIDUNGEN.md ADR-006 und
 * docs/SICHERHEIT.md). Die technische Ursache bleibt über `cause` erhalten,
 * Fehlermeldungen enthalten keine Namen, Adressen, Notizen oder sonstige
 * Feldinhalte, nur technische Bezeichner (Entität, ID, Feldname).
 */
export type RepositoryErrorCode =
  | "not_found"
  | "validation"
  | "conflict"
  | "reference_in_use"
  | "invalid_state"
  | "database_failure";

export class RepositoryError extends Error {
  readonly code: RepositoryErrorCode;

  constructor(code: RepositoryErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.code = code;
    this.name = "RepositoryError";
  }
}

export class NotFoundError extends RepositoryError {
  constructor(entity: string, id: string) {
    super("not_found", `${entity} with id "${id}" was not found`);
    this.name = "NotFoundError";
  }
}

export class ValidationError extends RepositoryError {
  constructor(message: string, options?: { cause?: unknown }) {
    super("validation", message, options);
    this.name = "ValidationError";
  }
}

export class ConflictError extends RepositoryError {
  constructor(message: string, options?: { cause?: unknown }) {
    super("conflict", message, options);
    this.name = "ConflictError";
  }
}

export class ReferenceInUseError extends RepositoryError {
  constructor(message: string, options?: { cause?: unknown }) {
    super("reference_in_use", message, options);
    this.name = "ReferenceInUseError";
  }
}

export class InvalidStateError extends RepositoryError {
  constructor(message: string) {
    super("invalid_state", message);
    this.name = "InvalidStateError";
  }
}

export class DatabaseFailureError extends RepositoryError {
  constructor(message: string, options?: { cause?: unknown }) {
    super("database_failure", message, options);
    this.name = "DatabaseFailureError";
  }
}

interface SqliteErrorLike {
  code?: string;
}

/**
 * Übersetzt rohe better-sqlite3-Constraint-Fehler in fachlich verständliche
 * Repository-Fehler. Dient als Rückfallnetz: Repositories prüfen Referenzen
 * und Eindeutigkeit im Regelfall bereits vor dem eigentlichen Schreibzugriff
 * (siehe einzelne Repository-Implementierungen), diese Abbildung fängt nur
 * ab, was trotzdem als SQLite-Fehler durchschlägt (z. B. Race Conditions).
 *
 * Bereits kontrolliert geworfene RepositoryError-Instanzen werden
 * unverändert weitergereicht.
 */
export function mapDatabaseError(error: unknown, context: string): RepositoryError {
  if (error instanceof RepositoryError) {
    return error;
  }

  const code = (error as SqliteErrorLike | undefined)?.code;

  if (code === "SQLITE_CONSTRAINT_UNIQUE") {
    return new ConflictError(`${context}: a record with this value already exists`, {
      cause: error,
    });
  }

  if (code === "SQLITE_CONSTRAINT_FOREIGNKEY" || code === "SQLITE_CONSTRAINT_TRIGGER") {
    return new ReferenceInUseError(`${context}: operation violates a foreign key relationship`, {
      cause: error,
    });
  }

  if (code === "SQLITE_CONSTRAINT_CHECK") {
    return new ValidationError(`${context}: a stored value violates a database constraint`, {
      cause: error,
    });
  }

  return new DatabaseFailureError(`${context}: an unexpected database error occurred`, {
    cause: error,
  });
}
