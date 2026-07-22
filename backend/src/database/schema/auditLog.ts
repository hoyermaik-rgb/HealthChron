import { sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Technische Grundlage für Audit-Logging (HC-01). Das fachliche Audit-Konzept
 * (wer/was/wann bei medizinischen Datensätzen) wird erst in späteren Phasen
 * erweitert, sobald Authentifizierung (ADR-007) entschieden ist.
 *
 * Verboten in `metadata` (siehe docs/SICHERHEIT.md, docs/PROJEKT.md Regel 11/12):
 * Gesundheitsdaten, Diagnosen, Medikamentennamen, Dokumenttitel, Secrets,
 * ungefilterte Request-Bodies, IP-Adressen (ohne späteres Datenschutzkonzept).
 * `userId` wird in HC-01 nicht erfasst, solange Authentifizierung (ADR-007) offen ist.
 */
export const auditLog = sqliteTable("audit_log", {
  id: text("id").primaryKey(),
  eventType: text("event_type").notNull(),
  entityType: text("entity_type"),
  entityId: text("entity_id"),
  action: text("action").notNull(),
  result: text("result").notNull(),
  metadata: text("metadata"),
  createdAt: text("created_at").notNull(),
});
