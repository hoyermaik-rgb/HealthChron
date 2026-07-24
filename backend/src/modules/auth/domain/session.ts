/**
 * Domänenobjekt für eine serverseitige Sitzung (HC-03.4,
 * docs/specs/Authentifizierung.md, Abschnitt "Sitzungsmodell (Konzept)").
 * Enthält bewusst kein `sessionTokenHash`- und kein `csrfTokenHash`-Feld:
 * Dieser Typ ist der Rückgabewert von `SessionRepository`, ein fehlendes
 * Feld verhindert auf Typebene, dass ein Hash versehentlich nach außen
 * dringt (analog zu `User`, das aus demselben Grund `passwordHash` weglässt,
 * siehe domain/user.ts).
 */
export interface Session {
  id: string;
  userId: string;
  createdAt: string;
  lastSeenAt: string;
  idleExpiresAt: string;
  absoluteExpiresAt: string;
  revokedAt: string | null;
}

/**
 * Prüft die Gültigkeit einer Sitzung nach dem Modell aus
 * docs/specs/Authentifizierung.md ("Sitzungsmodell (Konzept)"):
 *
 * nicht widerrufen UND jetzt < Idle-Ablauf UND jetzt < absoluter Ablauf
 * UND zugehöriger Benutzer aktiv
 *
 * Reiner Vergleich als String (lexikographisch): ISO-8601-Zeitstempel fester
 * Länge (siehe services/time.ts) sortieren als String identisch zu ihrer
 * chronologischen Reihenfolge, dieselbe Technik wie in den CHECK-Constraints
 * von `sessions` (backend/src/database/schema/sessions.ts).
 */
export function isSessionValid(
  session: Pick<Session, "revokedAt" | "idleExpiresAt" | "absoluteExpiresAt">,
  userActive: boolean,
  nowIso: string,
): boolean {
  return (
    session.revokedAt === null &&
    nowIso < session.idleExpiresAt &&
    nowIso < session.absoluteExpiresAt &&
    userActive
  );
}
