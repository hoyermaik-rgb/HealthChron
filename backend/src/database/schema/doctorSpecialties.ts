import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { doctors } from "./doctors";
import { specialties } from "./specialties";

/**
 * Many-to-many-Zuordnung Arzt zu Fachrichtung inklusive Primärkennzeichnung
 * (HC-02.1, docs/specs/Stammdaten.md).
 *
 * Eigener Surrogatschlüssel (id) statt zusammengesetztem Primärschlüssel,
 * damit eine spätere Erweiterung (z. B. um einen Gültigkeitszeitraum) ohne
 * Bruch des Primärschlüssels möglich bleibt (siehe Spezifikation).
 *
 * doctor_specialties_one_primary_idx erzwingt per partiellem Unique-Index
 * höchstens eine is_primary=true-Zeile pro Arzt (offene Frage aus HC-02.1
 * hiermit als Datenbank-Constraint entschieden, nicht nur Anwendungslogik).
 */
export const doctorSpecialties = sqliteTable(
  "doctor_specialties",
  {
    id: text("id").primaryKey(),
    doctorId: text("doctor_id")
      .notNull()
      .references(() => doctors.id, { onDelete: "restrict" }),
    specialtyId: text("specialty_id")
      .notNull()
      .references(() => specialties.id, { onDelete: "restrict" }),
    isPrimary: integer("is_primary", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("doctor_specialties_doctor_specialty_unique").on(
      table.doctorId,
      table.specialtyId,
    ),
    index("doctor_specialties_specialty_id_idx").on(table.specialtyId),
    uniqueIndex("doctor_specialties_one_primary_idx")
      .on(table.doctorId)
      .where(sql`${table.isPrimary} = 1`),
  ],
);
