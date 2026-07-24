import { and, eq, gt, lt, sql } from "drizzle-orm";
import type { AppDb } from "../../../database/connection";
import { loginAttempts } from "../../../database/schema";
import { generateId } from "../../../services/id";
import { nowIso } from "../../../services/time";
import { mapDatabaseError } from "../domain/errors";
import type { LoginAttempt, RecordLoginAttemptInput } from "../domain/loginAttempt";
import { toLoginAttempt } from "./sessionMappers";

/**
 * Datenzugriff für `login_attempts` (HC-03.4/HC-03.5). `record()` bleibt
 * append-only; die HC-03.5-Ergänzungen `countRecentFailures`/
 * `countRecentAttempts` sind reine Lesezugriffe für die Rate-Limit-Policy
 * (liegt in `domain/rateLimit.ts`), `deleteOlderThan` bedient die spätere
 * Bereinigungs-CLI. Kein Update — ein einmal erfasster Versuch wird nie
 * nachträglich verändert.
 */
export class LoginAttemptRepository {
  constructor(private readonly db: AppDb) {}

  record(input: RecordLoginAttemptInput): LoginAttempt {
    const id = generateId();
    const timestamp = nowIso();

    try {
      this.db
        .insert(loginAttempts)
        .values({
          id,
          usernameFingerprint: input.usernameFingerprint,
          sourceFingerprint: input.sourceFingerprint,
          attemptedAt: timestamp,
          succeeded: input.succeeded,
        })
        .run();
    } catch (error) {
      throw mapDatabaseError(error, "LoginAttemptRepository.record");
    }

    const row = this.db.select().from(loginAttempts).where(eq(loginAttempts.id, id)).get();
    return toLoginAttempt(row!);
  }

  /**
   * Zählt fehlgeschlagene Versuche für einen Benutzer-Fingerprint seit
   * `sinceIso` (HC-03.5, Konto-Rate-Limit, „5 fehlgeschlagene Versuche").
   *
   * Bewusst NUR `succeeded = false`: Ein Nutzer, der sich zwischendurch
   * erfolgreich anmeldet, darf dadurch nicht selbst näher an die eigene
   * Sperrschwelle rücken — nur tatsächliche Fehlschläge zählen für dieses
   * Konto. Ein erfolgreicher Login setzt die Zählung faktisch zurück, ohne
   * dass dafür ein expliziter Reset-Mechanismus nötig ist.
   */
  countRecentFailures(usernameFingerprint: string, sinceIso: string): number {
    try {
      const row = this.db
        .select({ count: sql<number>`count(*)` })
        .from(loginAttempts)
        .where(
          and(
            eq(loginAttempts.usernameFingerprint, usernameFingerprint),
            eq(loginAttempts.succeeded, false),
            gt(loginAttempts.attemptedAt, sinceIso),
          ),
        )
        .get();
      return row?.count ?? 0;
    } catch (error) {
      throw mapDatabaseError(error, "LoginAttemptRepository.countRecentFailures");
    }
  }

  /**
   * Zählt ALLE Versuche (erfolgreiche und fehlgeschlagene) für einen
   * Quell-Fingerprint seit `sinceIso` (HC-03.5, quellbasiertes Rate-Limit,
   * „20 Loginversuche").
   *
   * Bewusst OHNE `succeeded`-Filter — anders als `countRecentFailures`
   * oben, das ist Absicht, keine Inkonsistenz: Eine Quelle, die viele
   * verschiedene Konten durchprobiert (Credential Stuffing), soll
   * unabhängig vom Einzelergebnis jedes Versuchs begrenzt werden. Würde
   * hier nur nach `succeeded = false` gefiltert, könnte ein Angreifer mit
   * gelegentlich zufällig korrekten Treffern (fremde, ihm bekannte
   * Zugangsdaten) das Quell-Limit umgehen.
   */
  countRecentAttempts(sourceFingerprint: string, sinceIso: string): number {
    try {
      const row = this.db
        .select({ count: sql<number>`count(*)` })
        .from(loginAttempts)
        .where(
          and(
            eq(loginAttempts.sourceFingerprint, sourceFingerprint),
            gt(loginAttempts.attemptedAt, sinceIso),
          ),
        )
        .get();
      return row?.count ?? 0;
    } catch (error) {
      throw mapDatabaseError(error, "LoginAttemptRepository.countRecentAttempts");
    }
  }

  /**
   * Löscht Login-Versuche, die älter als `cutoffIso` sind (HC-03.5,
   * Bereinigungs-CLI, siehe `backend/src/database/schema/loginAttempts.ts`,
   * „Login-Versuche sind temporäre Sicherheitsdaten"). Liefert die Anzahl
   * gelöschter Zeilen zurück, damit die aufrufende CLI eine sinnvolle
   * Ausgabe machen kann.
   */
  deleteOlderThan(cutoffIso: string): number {
    try {
      const result = this.db
        .delete(loginAttempts)
        .where(lt(loginAttempts.attemptedAt, cutoffIso))
        .run();
      return result.changes;
    } catch (error) {
      throw mapDatabaseError(error, "LoginAttemptRepository.deleteOlderThan");
    }
  }
}
