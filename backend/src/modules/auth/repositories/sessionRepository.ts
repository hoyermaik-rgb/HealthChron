import { and, eq, isNull, isNotNull, lt, or } from "drizzle-orm";
import type { AppDb } from "../../../database/connection";
import { sessions, users } from "../../../database/schema";
import { generateId } from "../../../services/id";
import { nowIso } from "../../../services/time";
import { mapDatabaseError } from "../domain/errors";
import { isSessionValid, type Session } from "../domain/session";
import { toSession } from "./sessionMappers";

export interface CreateSessionInput {
  userId: string;
  sessionTokenHash: string;
  csrfTokenHash: string;
  idleExpiresAt: string;
  absoluteExpiresAt: string;
}

export interface ValidSessionLookup {
  session: Session;
  userId: string;
  userActive: boolean;
}

/**
 * Datenzugriff für `sessions` (HC-03.4). Rein synchron wie alle übrigen
 * Repositories im Projekt (better-sqlite3, siehe ADR-006). Setzt keine
 * Token- oder CSRF-Erzeugung um (liegt in modules/auth/security, HC-03.4) und
 * keine Sitzungsprüfungs-Middleware (folgt im Backend-Aufbau darauf).
 */
export class SessionRepository {
  constructor(private readonly db: AppDb) {}

  create(input: CreateSessionInput): Session {
    const id = generateId();
    const timestamp = nowIso();

    try {
      this.db
        .insert(sessions)
        .values({
          id,
          userId: input.userId,
          sessionTokenHash: input.sessionTokenHash,
          csrfTokenHash: input.csrfTokenHash,
          createdAt: timestamp,
          lastSeenAt: timestamp,
          idleExpiresAt: input.idleExpiresAt,
          absoluteExpiresAt: input.absoluteExpiresAt,
          revokedAt: null,
        })
        .run();
    } catch (error) {
      throw mapDatabaseError(error, "SessionRepository.create");
    }

    const row = this.db.select().from(sessions).where(eq(sessions.id, id)).get();
    return toSession(row!);
  }

  /**
   * Sucht eine Sitzung über ihren Token-Hash und liefert sie nur zurück,
   * wenn sie aktuell tatsächlich gültig ist (siehe `isSessionValid`).
   *
   * Sicherheitsanforderung: Eine nicht existierende, abgelaufene,
   * widerrufene oder einem inaktiven Benutzer zugehörige Sitzung muss für
   * den Aufrufer identisch aussehen (`undefined`) — sonst ließe sich über
   * das Antwortverhalten unterscheiden, ob ein Token jemals gültig war bzw.
   * warum es das nicht mehr ist, was Angreifern zusätzliche Informationen
   * liefert (Rückschlüsse auf Kontostatus, Sitzungsalter etc.).
   */
  findValidByTokenHash(sessionTokenHash: string, now: string): ValidSessionLookup | undefined {
    const row = this.db
      .select({ session: sessions, userActive: users.active })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(eq(sessions.sessionTokenHash, sessionTokenHash))
      .get();

    if (!row) {
      return undefined;
    }

    const session = toSession(row.session);
    if (!isSessionValid(session, row.userActive, now)) {
      return undefined;
    }

    return { session, userId: session.userId, userActive: row.userActive };
  }

  /**
   * Aktualisiert das gleitende Idle-Zeitfenster bei jedem authentifizierten
   * Zugriff (wird von der später gebauten Sitzungsprüfungs-Middleware
   * genutzt, siehe docs/specs/Authentifizierung.md "Sitzungsmodell").
   */
  touch(sessionId: string, newLastSeenAt: string, newIdleExpiresAt: string): void {
    try {
      this.db
        .update(sessions)
        .set({ lastSeenAt: newLastSeenAt, idleExpiresAt: newIdleExpiresAt })
        .where(eq(sessions.id, sessionId))
        .run();
    } catch (error) {
      throw mapDatabaseError(error, "SessionRepository.touch");
    }
  }

  /**
   * Widerruft eine einzelne Sitzung. Idempotent: Ein erneuter Aufruf für
   * eine bereits widerrufene oder nicht (mehr) existierende Sitzung wirft
   * nicht, sondern setzt `revoked_at` (bzw. tut schlicht nichts) — Logout
   * ist keine Operation, die bei doppeltem Aufruf fehlschlagen soll.
   */
  revoke(sessionId: string): void {
    try {
      this.db.update(sessions).set({ revokedAt: nowIso() }).where(eq(sessions.id, sessionId)).run();
    } catch (error) {
      throw mapDatabaseError(error, "SessionRepository.revoke");
    }
  }

  /**
   * Widerruft alle aktiven Sitzungen eines Benutzers ("Logout auf allen
   * Geräten", docs/SICHERHEIT.md).
   */
  revokeAllForUser(userId: string): void {
    try {
      this.db
        .update(sessions)
        .set({ revokedAt: nowIso() })
        .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)))
        .run();
    } catch (error) {
      throw mapDatabaseError(error, "SessionRepository.revokeAllForUser");
    }
  }

  /**
   * Liefert ausschließlich `csrf_token_hash` für eine Sitzung (HC-03.5).
   * Bewusste, eng begrenzte Ausnahme vom Prinzip „kein Hash nach außen"
   * (`Session` lässt beide Hash-Felder aus, siehe domain/session.ts) —
   * analog zu `UserRepository.getCredentialsByUsernameNormalized` (HC-03.4).
   * Ausschließlich für die CSRF-Prüfungs-Middleware gedacht; kein anderer
   * Aufrufer soll versehentlich an den Hash gelangen, indem er nur eine
   * `Session` erwartet.
   */
  getCsrfTokenHash(sessionId: string): string | undefined {
    try {
      const row = this.db
        .select({ csrfTokenHash: sessions.csrfTokenHash })
        .from(sessions)
        .where(eq(sessions.id, sessionId))
        .get();
      return row?.csrfTokenHash;
    } catch (error) {
      throw mapDatabaseError(error, "SessionRepository.getCsrfTokenHash");
    }
  }

  /**
   * Löscht Sitzungen, die entweder widerrufen wurden oder deren absoluter
   * Ablauf in der Vergangenheit liegt (HC-03.5, Bereinigungs-CLI, siehe
   * docs/RISIKEN.md „Veraltete Sitzungen"). Der Aufrufer übergibt bereits
   * `jetzt - Aufbewahrungsfrist` als `cutoffIso` für beide Bedingungen —
   * eine Sitzung muss also seit mindestens der Aufbewahrungsfrist widerrufen
   * bzw. abgelaufen sein, nicht lediglich irgendwann in der Vergangenheit.
   * Liefert die Anzahl gelöschter Zeilen zurück.
   */
  deleteRevokedOrExpiredBefore(cutoffIso: string): number {
    try {
      const result = this.db
        .delete(sessions)
        .where(
          or(
            and(isNotNull(sessions.revokedAt), lt(sessions.revokedAt, cutoffIso)),
            lt(sessions.absoluteExpiresAt, cutoffIso),
          ),
        )
        .run();
      return result.changes;
    } catch (error) {
      throw mapDatabaseError(error, "SessionRepository.deleteRevokedOrExpiredBefore");
    }
  }
}
