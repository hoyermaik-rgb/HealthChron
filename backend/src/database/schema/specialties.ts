import { sql } from "drizzle-orm";
import { check, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

/**
 * Normalisierte, wiederverwendbare Fachrichtungen (HC-02.1, docs/specs/Stammdaten.md).
 *
 * normalized_name ist eindeutig: Fachrichtungen sind — anders als Ärzte oder
 * Einrichtungen — ein bewusst kontrolliertes, wiederverwendbares Vokabular
 * ohne natürliche Namensdubletten. Kein archived_at: ein active-Flag genügt,
 * Fachrichtungen haben keinen Personenbezug (siehe Spezifikation).
 */
export const specialties = sqliteTable(
  "specialties",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    description: text("description"),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("specialties_normalized_name_unique").on(table.normalizedName),
    check("specialties_name_not_empty", sql`length(trim(${table.name})) > 0`),
    check(
      "specialties_normalized_name_not_empty",
      sql`length(trim(${table.normalizedName})) > 0`,
    ),
  ],
);
