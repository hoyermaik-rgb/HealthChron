/**
 * Rate-Limiting-Entscheidungslogik (HC-03.5, docs/specs/Authentifizierung.md,
 * Abschnitt "Brute-Force-Schutz und Rate Limiting (Konzept)"; Risiko 31 in
 * docs/RISIKEN.md).
 *
 * Reine, DB-freie Entscheidungsfunktionen: Diese Datei zählt selbst nichts
 * und fragt keine Datenbank ab — sie bekommt bereits fertig ermittelte
 * Zählwerte übergeben und vergleicht sie nur gegen die konfigurierten
 * Schwellwerte. Das eigentliche, absichtlich asymmetrische Zählen (pro
 * Benutzer nur fehlgeschlagene Versuche, pro Quelle alle Versuche) liegt in
 * der Repository-Schicht (`LoginAttemptRepository`), nicht hier — diese
 * Trennung hält die Schwellwert-Logik unabhängig von der konkreten
 * Datenzugriffsform testbar.
 */
export interface RateLimitConfig {
  userMaxFailures: number;
  userWindowMinutes: number;
  sourceMaxAttempts: number;
  sourceWindowMinutes: number;
}

export interface RateLimitCounts {
  /**
   * Anzahl fehlgeschlagener Login-Versuche für den betroffenen Anmeldenamen
   * im Zeitfenster `userWindowMinutes` (nur `succeeded = 0`-Zeilen, siehe
   * Kommentar oben).
   */
  userFailures: number;
  /**
   * Anzahl aller Login-Versuche (erfolgreich und fehlgeschlagen) von der
   * betroffenen Quelle im Zeitfenster `sourceWindowMinutes`.
   */
  sourceAttempts: number;
}

export function isRateLimited(counts: RateLimitCounts, config: RateLimitConfig): boolean {
  return (
    counts.userFailures >= config.userMaxFailures ||
    counts.sourceAttempts >= config.sourceMaxAttempts
  );
}

/**
 * Liefert eine sichere Wartezeit-Obergrenze in Sekunden, ohne den exakten
 * ältesten Zeitstempel im jeweiligen Zeitfenster abzufragen. `max(...)` statt
 * einer genaueren, aber zusätzlichen Datenbankabfrage: Der Client wartet nie
 * kürzer als tatsächlich nötig (sicher in Richtung "eher zu vorsichtig"),
 * "begrenzt" im Sinne der Anforderung ist damit erfüllt, ohne eine weitere
 * Abfrage nach dem exakten ältesten `login_attempts`-Eintrag einzuführen.
 */
export function computeRetryAfterSeconds(config: RateLimitConfig): number {
  return Math.max(config.userWindowMinutes, config.sourceWindowMinutes) * 60;
}
