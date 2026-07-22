import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { doctors } from "./doctors";
import { medicalFacilities } from "./medicalFacilities";

/**
 * Zeitlich begrenzte Zuordnung eines Arztes zu einer Einrichtung (HC-02.1,
 * docs/specs/Stammdaten.md).
 *
 * Historisierung über valid_from/valid_until (reines Datum, kein Zeitpunkt,
 * siehe Spezifikation "ID- und Zeitstrategie"). valid_until = NULL bedeutet
 * "weiterhin gültig". Eine Zuordnung wird durch Setzen von valid_until
 * beendet, nicht gelöscht — das ist die Archivierung dieser Tabelle.
 *
 * Mehrere parallele (aktive) Zuordnungen sind ausdrücklich erlaubt (ein Arzt
 * kann gleichzeitig an mehreren Einrichtungen tätig sein). Höchstens eine
 * davon darf primär sein — durchgesetzt über einen partiellen Unique-Index
 * auf aktive (valid_until IS NULL), primäre (is_primary = 1) Zuordnungen.
 *
 * Keine UNIQUE(doctor_id, facility_id): dieselbe Kombination kann über die
 * Zeit mehrfach vorkommen (Wiedereinstieg nach Wechsel).
 */
export const doctorFacilityAssignments = sqliteTable(
  "doctor_facility_assignments",
  {
    id: text("id").primaryKey(),
    doctorId: text("doctor_id")
      .notNull()
      .references(() => doctors.id, { onDelete: "restrict" }),
    facilityId: text("facility_id")
      .notNull()
      .references(() => medicalFacilities.id, { onDelete: "restrict" }),
    isPrimary: integer("is_primary", { mode: "boolean" }).notNull().default(false),
    validFrom: text("valid_from").notNull(),
    validUntil: text("valid_until"),
    phone: text("phone"),
    email: text("email"),
    notes: text("notes"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("doctor_facility_assignments_doctor_id_idx").on(table.doctorId),
    index("doctor_facility_assignments_facility_id_idx").on(table.facilityId),
    uniqueIndex("doctor_facility_assignments_one_active_primary_idx")
      .on(table.doctorId)
      .where(sql`${table.isPrimary} = 1 AND ${table.validUntil} IS NULL`),
    check(
      "doctor_facility_assignments_valid_until_after_from",
      sql`${table.validUntil} IS NULL OR ${table.validUntil} >= ${table.validFrom}`,
    ),
    check(
      "doctor_facility_assignments_email_basic_shape",
      sql`${table.email} IS NULL OR ${table.email} LIKE '%_@_%.%'`,
    ),
  ],
);
