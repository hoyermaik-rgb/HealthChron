import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { addresses } from "./addresses";

/**
 * Stammdatensatz für eine medizinische Einrichtung (HC-02.1, docs/specs/Stammdaten.md).
 *
 * facility_type: kontrollierte technische Werteliste statt Freitext und ohne
 * eigene facility_types-Tabelle (siehe Spezifikation, Abschnitt
 * "Einrichtungstypen — Werteliste statt Freitext").
 *
 * address_id ist optional: eine Einrichtung kann zunächst ohne erfasste
 * Adresse angelegt werden. ON DELETE RESTRICT, damit eine referenzierte
 * Adresse nicht versehentlich verwaist gelöscht werden kann.
 */
export const FACILITY_TYPES = [
  "arztpraxis",
  "gemeinschaftspraxis",
  "medizinisches_versorgungszentrum",
  "krankenhaus",
  "klinik",
  "labor",
  "radiologie",
  "physiotherapie",
  "apotheke",
  "reha_einrichtung",
  "sonstige",
] as const;

export type FacilityType = (typeof FACILITY_TYPES)[number];

export const medicalFacilities = sqliteTable(
  "medical_facilities",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    facilityType: text("facility_type", { enum: FACILITY_TYPES }).notNull(),
    addressId: text("address_id").references(() => addresses.id, { onDelete: "restrict" }),
    phone: text("phone"),
    email: text("email"),
    website: text("website"),
    notes: text("notes"),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    archivedAt: text("archived_at"),
  },
  (table) => [
    index("medical_facilities_name_idx").on(table.name),
    index("medical_facilities_address_id_idx").on(table.addressId),
    check("medical_facilities_name_not_empty", sql`length(trim(${table.name})) > 0`),
    check(
      "medical_facilities_facility_type_valid",
      sql`${table.facilityType} IN (${sql.raw(FACILITY_TYPES.map((value) => `'${value}'`).join(", "))})`,
    ),
    check(
      "medical_facilities_email_basic_shape",
      sql`${table.email} IS NULL OR ${table.email} LIKE '%_@_%.%'`,
    ),
    check(
      "medical_facilities_archived_implies_inactive",
      sql`${table.archivedAt} IS NULL OR ${table.active} = 0`,
    ),
  ],
);
