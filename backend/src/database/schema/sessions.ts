import { sql } from "drizzle-orm";
import { check, index, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { users } from "./users";

/**
 * Serverseitige Sitzung (HC-03.1/HC-03.2, docs/specs/Authentifizierung.md,
 * ADR-007). Kein JWT: Der Session-Token existiert nur als zufälliger
 * Klartextwert beim Client, die Datenbank speichert ausschließlich dessen
 * Hash. Gleiches gilt für den sitzungsgebundenen CSRF-Token.
 *
 * ON DELETE RESTRICT auf user_id: Benutzerkonten werden nicht physisch
 * gelöscht (nur deaktiviert), daher darf ein Benutzer mit bestehenden
 * Sitzungen nicht gelöscht werden können (siehe ADR-007, Begründung
 * "Deaktivierung statt Löschung", analog zu doctors/medical_facilities
 * in HC-02).
 *
 * Die Gültigkeitsprüfung (revoked_at IS NULL AND jetzt < idle_expires_at
 * AND jetzt < absolute_expires_at AND Benutzer aktiv) wird erst in HC-03.4
 * implementiert; das Schema bildet nur die dafür nötigen Zeitfelder ab.
 * Widerrufene Sitzungen werden nicht gelöscht, um Auditierbarkeit zu
 * erhalten (Bereinigung ist ein späterer, hier noch nicht umgesetzter
 * Schritt, siehe docs/RISIKEN.md "Veraltete Sitzungen"/HC-03.5).
 *
 * Bewusst keine device_label-, user_agent_hash- oder source_fingerprint-
 * Spalten: HC-03.1 nennt sie nur als optionale Möglichkeit "bei klarer
 * Begründung"; ein konkreter Bedarf besteht erst mit der tatsächlichen
 * Login-Implementierung (HC-03.4) und wird bei Bedarf per neuer Migration
 * nachgerüstet, statt jetzt auf Vorrat angelegt zu werden.
 */
export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    sessionTokenHash: text("session_token_hash").notNull(),
    csrfTokenHash: text("csrf_token_hash").notNull(),
    createdAt: text("created_at").notNull(),
    lastSeenAt: text("last_seen_at").notNull(),
    idleExpiresAt: text("idle_expires_at").notNull(),
    absoluteExpiresAt: text("absolute_expires_at").notNull(),
    revokedAt: text("revoked_at"),
  },
  (table) => [
    index("sessions_user_id_idx").on(table.userId),
    index("sessions_idle_expires_at_idx").on(table.idleExpiresAt),
    index("sessions_absolute_expires_at_idx").on(table.absoluteExpiresAt),
    index("sessions_revoked_at_idx").on(table.revokedAt),
    uniqueIndex("sessions_session_token_hash_unique").on(table.sessionTokenHash),
    check(
      "sessions_session_token_hash_not_empty",
      sql`length(trim(${table.sessionTokenHash})) > 0`,
    ),
    check("sessions_csrf_token_hash_not_empty", sql`length(trim(${table.csrfTokenHash})) > 0`),
    check("sessions_last_seen_after_created", sql`${table.lastSeenAt} >= ${table.createdAt}`),
    check("sessions_idle_expires_after_created", sql`${table.idleExpiresAt} > ${table.createdAt}`),
    check(
      "sessions_absolute_expires_after_created",
      sql`${table.absoluteExpiresAt} > ${table.createdAt}`,
    ),
    check(
      "sessions_idle_not_after_absolute",
      sql`${table.idleExpiresAt} <= ${table.absoluteExpiresAt}`,
    ),
    check(
      "sessions_revoked_not_before_created",
      sql`${table.revokedAt} IS NULL OR ${table.revokedAt} >= ${table.createdAt}`,
    ),
  ],
);
