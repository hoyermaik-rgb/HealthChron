import { sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Rein technische Anwendungseinstellungen (HC-01).
 * Keine Secrets, keine Gesundheitsdaten — siehe docs/PROJEKT.md Regel 6/7 und
 * docs/ENTSCHEIDUNGEN.md ADR-006.
 */
export const settings = sqliteTable("settings", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  valueType: text("value_type").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});
