/**
 * Kontrollierte Fehlerklassen für das Auth-Modul (HC-03.3). Eigene, kleine
 * Hierarchie statt Wiederverwendung von `modules/masterData/domain/errors.ts`:
 * Module bleiben bewusst voneinander unabhängig (siehe
 * `backend/tests/integration/masterData/security.test.ts`, das Importe aus
 * `modules/masterData` außerhalb dieses Verzeichnisses verbietet — dieselbe
 * Kapselung gilt spiegelbildlich für `modules/auth`).
 *
 * Repositories und Services in diesem Modul werfen ausschließlich diese
 * Fehler nach außen, nie rohe SQLite-/Drizzle-Fehler oder Argon2-Fehler
 * (siehe docs/ENTSCHEIDUNGEN.md ADR-006, docs/SICHERHEIT.md). Meldungen
 * enthalten keine Passwörter, Hashes oder Salts.
 */
export type AuthErrorCode =
  | "not_found"
  | "validation"
  | "conflict"
  | "invalid_state"
  | "database_failure"
  | "invalid_credentials"
  | "csrf_validation"
  | "rate_limited";

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.code = code;
    this.name = "AuthError";
  }
}

export class NotFoundError extends AuthError {
  constructor(message: string) {
    super("not_found", message);
    this.name = "NotFoundError";
  }
}

export class ValidationError extends AuthError {
  constructor(message: string, options?: { cause?: unknown }) {
    super("validation", message, options);
    this.name = "ValidationError";
  }
}

export class ConflictError extends AuthError {
  constructor(message: string, options?: { cause?: unknown }) {
    super("conflict", message, options);
    this.name = "ConflictError";
  }
}

export class InvalidStateError extends AuthError {
  constructor(message: string) {
    super("invalid_state", message);
    this.name = "InvalidStateError";
  }
}

export class DatabaseFailureError extends AuthError {
  constructor(message: string, options?: { cause?: unknown }) {
    super("database_failure", message, options);
    this.name = "DatabaseFailureError";
  }
}

/**
 * Anmeldung fehlgeschlagen (HC-03.4, loginService). Bewusst eine einzige
 * Fehlerklasse für alle drei denkbaren Ursachen (unbekannter Anmeldename,
 * falsches Passwort, deaktiviertes Konto) — der API-Layer darf diese
 * Ursachen niemals unterscheiden (siehe docs/specs/Authentifizierung.md,
 * "Fachliche Anforderungen"), daher trägt auch der Fehler selbst keine
 * Information darüber, welcher der drei Fälle vorlag.
 */
export class InvalidCredentialsError extends AuthError {
  constructor(message: string) {
    super("invalid_credentials", message);
    this.name = "InvalidCredentialsError";
  }
}

/**
 * CSRF-Token fehlt im Request oder stimmt nicht mit dem für die Sitzung
 * gespeicherten Hash überein (HC-03.5, domain/csrfVerification.ts). Beide
 * Ursachen werfen denselben Fehler — der API-Layer unterscheidet "fehlt"
 * nicht von "falsch" (siehe HC-03.5-Sicherheitsanalyse).
 */
export class CsrfValidationError extends AuthError {
  constructor(message: string) {
    super("csrf_validation", message);
    this.name = "CsrfValidationError";
  }
}

/**
 * Login-Versuch wegen Rate Limiting abgelehnt (HC-03.5,
 * domain/rateLimit.ts). Trägt bewusst denselben Default-Meldungstext wie
 * `InvalidCredentialsError` ("Invalid username or password") — unbekannter
 * Anmeldename, falsches Passwort, deaktiviertes Konto und aktive Begrenzung
 * müssen für den Aufrufer identisch aussehen (siehe
 * docs/specs/Authentifizierung.md, "Fachliche Anforderungen"). Nur der
 * HTTP-Status und ein zusätzlicher `Retry-After`-Header unterscheiden sich,
 * beides Sache des API-Layers, nicht dieser Fehlerklasse.
 */
export class RateLimitedError extends AuthError {
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number, message: string = "Invalid username or password") {
    super("rate_limited", message);
    this.name = "RateLimitedError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

interface SqliteErrorLike {
  code?: string;
}

/**
 * Übersetzt rohe better-sqlite3-Constraint-Fehler in fachlich verständliche
 * Auth-Fehler. Dient als Rückfallnetz für Race Conditions: `UserRepository`
 * prüft Zustand und Eindeutigkeit im Regelfall bereits vor dem eigentlichen
 * Schreibzugriff innerhalb derselben Transaktion.
 */
export function mapDatabaseError(error: unknown, context: string): AuthError {
  if (error instanceof AuthError) {
    return error;
  }

  const code = (error as SqliteErrorLike | undefined)?.code;

  if (code === "SQLITE_CONSTRAINT_UNIQUE") {
    return new ConflictError(`${context}: a record with this value already exists`, {
      cause: error,
    });
  }

  if (code === "SQLITE_CONSTRAINT_FOREIGNKEY" || code === "SQLITE_CONSTRAINT_TRIGGER") {
    return new ConflictError(`${context}: operation violates a foreign key relationship`, {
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
