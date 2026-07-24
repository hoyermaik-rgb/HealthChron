import type { AppDb } from "../../database/connection";
import { SessionRepository } from "./repositories/sessionRepository";

/**
 * Logout-Orchestrierung (HC-03.4). Beide Funktionen sind dünne Wrapper um
 * `SessionRepository`, liegen aber bewusst hier (statt inline im Router) —
 * konsistent mit dem Service-Layer-Muster aus `authService.ts` und für sich
 * genommen testbar, ohne Express-Objekte zu benötigen.
 */
export function logout(db: AppDb, sessionId: string): void {
  new SessionRepository(db).revoke(sessionId);
}

/**
 * "Logout auf allen Geräten" (docs/SICHERHEIT.md): widerruft alle Sitzungen
 * des Benutzers, nicht nur die aktuelle.
 */
export function logoutAll(db: AppDb, userId: string): void {
  new SessionRepository(db).revokeAllForUser(userId);
}
