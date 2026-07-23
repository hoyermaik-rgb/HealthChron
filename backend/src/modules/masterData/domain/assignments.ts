export interface DoctorSpecialty {
  id: string;
  doctorId: string;
  specialtyId: string;
  isPrimary: boolean;
  createdAt: string;
}

export interface AssignSpecialtyInput {
  doctorId: string;
  specialtyId: string;
  isPrimary?: boolean;
}

export interface DoctorFacilityAssignment {
  id: string;
  doctorId: string;
  facilityId: string;
  isPrimary: boolean;
  /** Reines Datum (`YYYY-MM-DD`), keine Uhrzeit. */
  validFrom: string;
  /** `null` bedeutet "weiterhin gültig". */
  validUntil: string | null;
  phone: string | null;
  email: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDoctorFacilityAssignmentInput {
  doctorId: string;
  facilityId: string;
  isPrimary?: boolean;
  validFrom: string;
  validUntil?: string | null;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
}

/**
 * `doctorId`/`facilityId` sind nach dem Anlegen unveränderlich; `isPrimary`
 * wird ausschließlich über `setPrimary` geändert (siehe Auftrag Abschnitt 14).
 */
export interface UpdateDoctorFacilityAssignmentInput {
  validFrom?: string;
  validUntil?: string | null;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
}

/**
 * Definiert einheitlich, was "aktiv" bedeutet (siehe Auftrag Abschnitt 14):
 * `validFrom <= Bezugsdatum` und (`validUntil` ist `null` oder `validUntil >= Bezugsdatum`).
 * Alle drei Werte sind reine Kalenderdaten (`YYYY-MM-DD`), lexikographischer
 * Vergleich ist damit gleichbedeutend mit chronologischem Vergleich.
 */
export function isAssignmentActive(
  assignment: Pick<DoctorFacilityAssignment, "validFrom" | "validUntil">,
  referenceDate: string,
): boolean {
  if (assignment.validFrom > referenceDate) {
    return false;
  }
  return assignment.validUntil === null || assignment.validUntil >= referenceDate;
}

/** Aktuelles Datum als reines `YYYY-MM-DD`, für Standardabfragen ohne übergebenes Bezugsdatum. */
export function todayDateOnly(): string {
  return new Date().toISOString().slice(0, 10);
}
