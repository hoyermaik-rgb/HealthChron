import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Datensparsame Grundlage für späteres Rate Limiting (HC-03.1/HC-03.2,
 * docs/specs/Authentifizierung.md, ADR-007).
 *
 * Kein Klartext-Benutzername, keine vollständige IP-Adresse: Beide Felder
 * speichern nur einen serverseitig erzeugten Fingerprint bzw. Hash. Die
 * konkrete Fingerprint-Erzeugung folgt erst in HC-03.4; diese Tabelle
 * speichert ausschließlich das Ergebnis.
 *
 * Login-Versuche sind temporäre Sicherheitsdaten: Eine konkrete
 * Aufbewahrungsdauer und ein Bereinigungsjob werden erst mit der
 * Rate-Limit-Implementierung (HC-03.5) festgelegt, hier noch nicht
 * umgesetzt (siehe docs/RISIKEN.md).
 *
 * Bewusst keine failure_category-Spalte: Ein konkreter, ausschließlich
 * nicht benutzerexistenz-offenlegender Wertebereich dafür ist noch nicht
 * definiert; wird bei Bedarf per neuer Migration nachgerüstet.
 */
export const loginAttempts = sqliteTable(
  "login_attempts",
  {
    id: text("id").primaryKey(),
    usernameFingerprint: text("username_fingerprint").notNull(),
    sourceFingerprint: text("source_fingerprint").notNull(),
    attemptedAt: text("attempted_at").notNull(),
    succeeded: integer("succeeded", { mode: "boolean" }).notNull(),
  },
  (table) => [
    index("login_attempts_username_fingerprint_idx").on(table.usernameFingerprint),
    index("login_attempts_source_fingerprint_idx").on(table.sourceFingerprint),
    index("login_attempts_attempted_at_idx").on(table.attemptedAt),
    index("login_attempts_username_fingerprint_attempted_at_idx").on(
      table.usernameFingerprint,
      table.attemptedAt,
    ),
    check(
      "login_attempts_username_fingerprint_not_empty",
      sql`length(trim(${table.usernameFingerprint})) > 0`,
    ),
    check(
      "login_attempts_source_fingerprint_not_empty",
      sql`length(trim(${table.sourceFingerprint})) > 0`,
    ),
    check("login_attempts_succeeded_is_boolean", sql`${table.succeeded} IN (0, 1)`),
  ],
);
