/**
 * Origin-Prüfung für `POST /api/auth/login` (HC-03.5). Schützt vor
 * Cross-Site-Login-Forms, ohne dass dafür ein sitzungsgebundenes
 * CSRF-Token nötig wäre — vor einem erfolgreichen Login existiert noch
 * keine Sitzung und damit kein solches Token. Umsetzung der OWASP-CSRF-
 * Prevention-Cheat-Sheet-Empfehlung "Verifying Origin with Standard
 * Headers" genau für diesen Fall.
 *
 * Bewusst strikt: Fehlen sowohl `Origin` als auch `Referer`, wird die
 * Anfrage abgelehnt (`false`). Ein legitimer Browser-POST sendet praktisch
 * immer mindestens einen der beiden Header; das gleichzeitige Fehlen
 * beider ist verdächtig genug für eine Ablehnung, ohne dafür eine
 * Benutzer-Session vorauszusetzen (siehe Auftrag). Kein übersehener
 * Sonderfall — absichtlich so entschieden.
 */
export interface OriginCheckInput {
  originHeader?: string | undefined;
  refererHeader?: string | undefined;
  requestHost?: string | undefined;
}

function extractHost(url: string): string | undefined {
  try {
    return new URL(url).host;
  } catch {
    return undefined;
  }
}

export function isSameOriginRequest(input: OriginCheckInput): boolean {
  if (input.originHeader) {
    const originHost = extractHost(input.originHeader);
    return originHost !== undefined && originHost === input.requestHost;
  }

  if (input.refererHeader) {
    const refererHost = extractHost(input.refererHeader);
    return refererHost !== undefined && refererHost === input.requestHost;
  }

  return false;
}
