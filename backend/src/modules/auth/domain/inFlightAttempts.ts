/**
 * In-Prozess-Reservierungszähler gegen die Race Condition zwischen
 * Rate-Limit-Zählung und Protokollierung bei parallelen Login-Versuchen
 * (HC-03.5, Risiko 39 in docs/RISIKEN.md). `loginService.ts` liest die
 * DB-Zähler synchron, schreibt den Audit-Eintrag aber erst nach dem
 * asynchronen `verifyPassword`-Aufruf — ohne diese Ergänzung könnten mehrere
 * gleichzeitig eintreffende Anfragen denselben, noch nicht aktualisierten
 * DB-Zählerstand lesen und die konfigurierten Schwellenwerte dadurch in einem
 * einzelnen, gezielt parallelen Anfrageschub deutlich überschreiten.
 *
 * Wirkt ausschließlich innerhalb eines einzelnen Node-Prozesses (siehe
 * ADR-004, Single-Instance-Betrieb) — bei einer künftigen Mehrinstanz-
 * Erweiterung reicht dieser In-Memory-Zähler allein nicht mehr aus (analog zu
 * Risiko 11, "Gleichzeitige SQLite-Schreibzugriffe").
 */
export interface InFlightAttemptTracker {
  /** Reserviert einen Versuch, bevor die teure, asynchrone Prüfung beginnt. */
  reserve(key: string): void;
  /** Gibt die Reservierung frei, sobald der DB-Eintrag geschrieben ist. */
  release(key: string): void;
  /** Anzahl aktuell reservierter, noch nicht in der DB sichtbarer Versuche. */
  get(key: string): number;
}

export function createInFlightAttemptTracker(): InFlightAttemptTracker {
  const counts = new Map<string, number>();

  return {
    reserve(key: string): void {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    },
    release(key: string): void {
      const current = counts.get(key) ?? 0;
      if (current <= 1) {
        counts.delete(key);
      } else {
        counts.set(key, current - 1);
      }
    },
    get(key: string): number {
      return counts.get(key) ?? 0;
    },
  };
}
