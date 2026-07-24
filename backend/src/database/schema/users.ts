import { sql } from "drizzle-orm";
import { check, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

/**
 * Lokales Benutzerkonto (HC-03.1/HC-03.2, docs/specs/Authentifizierung.md, ADR-007).
 *
 * HealthChron ist zunächst eine Einzelnutzeranwendung: Die Tabelle kann
 * technisch mehrere Zeilen aufnehmen, die Erstellung des ersten/einzigen
 * aktiven Kontos wird jedoch erst durch die CLI-Setup-Logik (HC-03.3)
 * kontrolliert — bewusst keine Datenbank-Constraint, die dauerhaft genau
 * einen Benutzer erzwingt (würde eine spätere ChronSuite-Mehrbenutzer-
 * erweiterung unnötig erschweren).
 *
 * username_normalized ist eindeutig und wird zentral, deterministisch aus
 * username abgeleitet (trimmen, Kleinschreibung, Leerzeichen vereinheit-
 * lichen) — die Normalisierungsfunktion selbst ist Anwendungslogik und
 * folgt erst mit der Kontoerstellung (HC-03.3), hier nur das Schema.
 *
 * password_hash enthält später einen Argon2id-Hash (HC-03.3). Kein
 * separates Salt-Feld, da das Argon2id-Hashformat den Salt bereits enthält.
 *
 * external_identity_id ist eine optionale, aktuell ungenutzte Vorbereitung
 * für eine spätere zentrale ChronSuite-Identität: kein Fremdschlüssel
 * (ChronCore existiert nicht), keine automatische Befüllung, kein Login
 * über dieses Feld. Ein SQLite-UNIQUE-Index behandelt mehrere NULL-Werte
 * bereits als voneinander verschieden, erzwingt Eindeutigkeit also nur für
 * tatsächlich gesetzte Werte.
 */
export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    username: text("username").notNull(),
    usernameNormalized: text("username_normalized").notNull(),
    passwordHash: text("password_hash").notNull(),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    passwordChangedAt: text("password_changed_at").notNull(),
    lastLoginAt: text("last_login_at"),
    externalIdentityId: text("external_identity_id"),
  },
  (table) => [
    uniqueIndex("users_username_normalized_unique").on(table.usernameNormalized),
    uniqueIndex("users_external_identity_id_unique").on(table.externalIdentityId),
    check("users_username_not_empty", sql`length(trim(${table.username})) > 0`),
    check("users_username_max_length", sql`length(${table.username}) <= 255`),
    check(
      "users_username_normalized_not_empty",
      sql`length(trim(${table.usernameNormalized})) > 0`,
    ),
    check("users_password_hash_not_empty", sql`length(trim(${table.passwordHash})) > 0`),
    check("users_active_is_boolean", sql`${table.active} IN (0, 1)`),
  ],
);
