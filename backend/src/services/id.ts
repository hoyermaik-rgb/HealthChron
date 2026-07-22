import { v7 as uuidv7 } from "uuid";

/**
 * Zentrale ID-Erzeugung (siehe docs/fortschritt/HC-01.md, Abschnitt "ID-Strategie").
 *
 * UUIDv7: zeitlich sortierbar, praktisch kollisionsfrei, kein fortlaufender
 * öffentlicher Zähler. Nutzt die etablierte, gepflegte `uuid`-Bibliothek statt
 * einer Eigenimplementierung. IDs werden als TEXT gespeichert.
 *
 * In HC-01 nur für technische Tabellen (settings, audit_log) verwendet; die
 * endgültige fachliche Nutzung (z. B. für appointments, medications) wird in
 * HC-02 bestätigt.
 */
export function generateId(): string {
  return uuidv7();
}
