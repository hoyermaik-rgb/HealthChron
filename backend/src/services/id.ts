import { v7 as uuidv7 } from "uuid";

/**
 * Zentrale ID-Erzeugung (siehe docs/fortschritt/HC-01.md, Abschnitt "ID-Strategie").
 *
 * UUIDv7: zeitlich sortierbar, praktisch kollisionsfrei, kein fortlaufender
 * öffentlicher Zähler. Nutzt die etablierte, gepflegte `uuid`-Bibliothek statt
 * einer Eigenimplementierung. IDs werden als TEXT gespeichert.
 *
 * In HC-01 zunächst nur für technische Tabellen (settings, audit_log)
 * verwendet. Seit HC-02.2 (ADR-010, Status "Angenommen") auch für alle
 * fachlichen Stammdaten-Primärschlüssel (doctors, medical_facilities,
 * specialties, addresses, doctor_specialties, doctor_facility_assignments).
 */
export function generateId(): string {
  return uuidv7();
}
