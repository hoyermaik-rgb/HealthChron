import type { SortDirection } from "./pagination";

export interface Specialty {
  id: string;
  name: string;
  normalizedName: string;
  description: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * `normalizedName` ist bewusst kein Eingabefeld: Es wird ausschließlich
 * serverseitig aus `name` abgeleitet (siehe Auftrag Abschnitt 10, "wird nicht
 * ungeprüft vom Aufrufer übernommen").
 */
export interface CreateSpecialtyInput {
  name: string;
  description?: string | null;
}

export interface UpdateSpecialtyInput {
  name?: string;
  description?: string | null;
}

export interface SpecialtyFilter {
  active?: boolean;
  searchText?: string;
}

export type SpecialtySortField = "name" | "updatedAt";

export interface SpecialtySort {
  field: SpecialtySortField;
  direction: SortDirection;
}

/**
 * Zentrale, deterministische Normalisierung von Fachrichtungsnamen: trimmen,
 * zusammenhängende Leerzeichen vereinheitlichen, Kleinschreibung für den
 * Vergleich. Keine medizinische Interpretation oder Synonymerkennung (siehe
 * Auftrag Abschnitt 10, docs/specs/Stammdaten.md "Offene Fragen" Punkt 8).
 *
 * Nutzt `toLocaleLowerCase("de-DE")`, damit deutsche Umlaute korrekt
 * behandelt werden (siehe Risiko "Unicode- und Suchnormalisierung").
 */
export function normalizeSpecialtyName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("de-DE");
}
