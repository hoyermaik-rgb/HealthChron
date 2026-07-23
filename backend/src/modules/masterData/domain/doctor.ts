import type { SortDirection } from "./pagination";
import type { DoctorFacilityAssignment } from "./assignments";
import type { Specialty } from "./specialty";

export interface Doctor {
  id: string;
  title: string | null;
  firstName: string;
  lastName: string;
  /** Roher gespeicherter Wert, exakt wie in der Datenbank (kann `null` sein). */
  displayName: string | null;
  /**
   * `displayName`, falls gesetzt, sonst aus `title`/`firstName`/`lastName`
   * abgeleitet (siehe Auftrag Abschnitt 11 und `deriveDisplayName` unten).
   * Reiner Rückgabewert, wird nicht in `displayName` zurückgeschrieben.
   */
  effectiveDisplayName: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
  uiColor: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface DoctorSpecialtyAssignment {
  specialty: Specialty;
  isPrimary: boolean;
}

export interface DoctorDetails extends Doctor {
  specialties: DoctorSpecialtyAssignment[];
  facilityAssignments: DoctorFacilityAssignment[];
}

export interface CreateDoctorInput {
  title?: string | null;
  firstName: string;
  lastName: string;
  displayName?: string | null;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
  uiColor?: string | null;
}

export interface UpdateDoctorInput {
  title?: string | null;
  firstName?: string;
  lastName?: string;
  displayName?: string | null;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
  uiColor?: string | null;
}

export interface DoctorFilter {
  /** Freitextsuche über Vorname, Nachname und Anzeigename. */
  searchText?: string;
  /** `true` nur aktive, `false` nur archivierte, weggelassen: beide. */
  active?: boolean;
  specialtyId?: string;
  facilityId?: string;
  /** Ort der zugeordneten Einrichtungsadresse. */
  city?: string;
}

export type DoctorSortField = "lastName" | "firstName" | "updatedAt" | "active";

export interface DoctorSort {
  field: DoctorSortField;
  direction: SortDirection;
}

/**
 * Reine Ableitungsfunktion für den Anzeigenamen, analog zu den bestehenden
 * `backend/src/services/`-Helfern aus HC-01 (siehe
 * docs/specs/Stammdaten.md, Abschnitt "Anzeigename").
 */
export function deriveDisplayName(
  title: string | null,
  firstName: string,
  lastName: string,
): string {
  return title ? `${title} ${firstName} ${lastName}` : `${firstName} ${lastName}`;
}
