import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Stammdatensatz für einen Arzt als Person (HC-02.1/HC-02.2, docs/specs/Stammdaten.md).
 *
 * Bewusst KEINE specialty_id-Spalte: ein Arzt kann mehreren Fachrichtungen
 * zugeordnet sein, siehe doctor_specialties (Auflösung des Widerspruchs im
 * ursprünglichen HC-02.2-Auftrag, dokumentiert in docs/specs/Stammdaten.md
 * und docs/fortschritt/HC-02-Spezifikation.md).
 *
 * display_name, phone, email, ui_color: Erweiterung gegenüber der
 * ursprünglichen HC-02.1-Spezifikation, explizit mit diesem Auftrag (HC-02.2)
 * angefordert. display_name ist berechenbar, wird hier aber zusätzlich als
 * editierbares Feld geführt (Abweichung von der in HC-02.1 dokumentierten
 * Entscheidung, keinen persistierten Anzeigenamen zu führen) — Anwendungslogik
 * für eine automatische Ableitung folgt erst mit der API (HC-04), hier nur
 * Schema. ui_color ist ein reines UI-Hilfsfeld ohne fachliche Bedeutung.
 *
 * Archivierung statt Löschen: archived_at gesetzt statt DELETE, archivierte
 * Ärzte bleiben in bestehenden Zuordnungen sichtbar (siehe Spezifikation).
 */
export const doctors = sqliteTable(
  "doctors",
  {
    id: text("id").primaryKey(),
    title: text("title"),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    displayName: text("display_name"),
    phone: text("phone"),
    email: text("email"),
    notes: text("notes"),
    uiColor: text("ui_color"),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    archivedAt: text("archived_at"),
  },
  (table) => [
    index("doctors_last_name_idx").on(table.lastName),
    check("doctors_first_name_not_empty", sql`length(trim(${table.firstName})) > 0`),
    check("doctors_last_name_not_empty", sql`length(trim(${table.lastName})) > 0`),
    check(
      "doctors_email_basic_shape",
      sql`${table.email} IS NULL OR ${table.email} LIKE '%_@_%.%'`,
    ),
    check(
      "doctors_ui_color_hex_shape",
      sql`${table.uiColor} IS NULL OR (length(${table.uiColor}) = 7 AND ${table.uiColor} GLOB '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]')`,
    ),
    check(
      "doctors_archived_implies_inactive",
      sql`${table.archivedAt} IS NULL OR ${table.active} = 0`,
    ),
  ],
);
