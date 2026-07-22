/**
 * Zentrale Zeitstempel-Erzeugung (siehe docs/fortschritt/HC-01.md, Abschnitt
 * "Zeit- und Metadatenregeln").
 *
 * Format: ISO-8601 in UTC (z. B. "2026-07-22T14:03:00.000Z"), als TEXT
 * gespeichert. Begründung: menschenlesbar, eindeutig, bei fester Formatlänge
 * lexikographisch gleich chronologisch sortierbar, verbreiteter Standard,
 * keine Mehrdeutigkeit durch lokale Zeitzonen (siehe ADR-006, "Zeit- und
 * Zahlenwerte" — konkrete Speicherung von Kalenderdaten ohne Uhrzeit folgt
 * erst mit dem fachlichen Datenmodell in HC-01/HC-02).
 */
export function nowIso(): string {
  return new Date().toISOString();
}
