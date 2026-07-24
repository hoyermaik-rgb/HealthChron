/**
 * Kleine Datums-Rechenhilfe für Sitzungs-Ablaufzeiten (HC-03.4). Keine neue
 * Abhängigkeit (ADR-006, kein Bedarf für eine Datumsbibliothek): reine
 * `Date`-Arithmetik auf Basis der ISO-8601-Zeitstempel aus `services/time.ts`.
 * Zentral an einer Stelle, damit `loginService` (initiale Ablaufzeiten beim
 * Login) und `sessionCheckMiddleware` (gleitendes Idle-Fenster bei jedem
 * authentifizierten Zugriff) dieselbe Berechnung verwenden.
 */
export function addMinutesIso(iso: string, minutes: number): string {
  return new Date(new Date(iso).getTime() + minutes * 60_000).toISOString();
}

export function addHoursIso(iso: string, hours: number): string {
  return new Date(new Date(iso).getTime() + hours * 60 * 60_000).toISOString();
}

/**
 * Deckelt einen berechneten Idle-Ablauf auf den absoluten Ablauf einer
 * Sitzung. Spiegelt die DB-CHECK-Constraint `idle_expires_at <=
 * absolute_expires_at` (backend/src/database/schema/sessions.ts) — ohne
 * diese Deckelung könnte das gleitende Idle-Fenster in der Middleware
 * einen Wert oberhalb des absoluten Ablaufs schreiben und die Constraint
 * verletzen.
 */
export function capIdleExpiry(candidateIdleExpiresAt: string, absoluteExpiresAt: string): string {
  return candidateIdleExpiresAt < absoluteExpiresAt ? candidateIdleExpiresAt : absoluteExpiresAt;
}
