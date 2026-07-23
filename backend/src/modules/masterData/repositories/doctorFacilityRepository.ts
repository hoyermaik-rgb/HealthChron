import { and, asc, desc, eq, isNull } from "drizzle-orm";
import type { AppDb } from "../../../database/connection";
import { withTransaction } from "../../../database/transactions";
import { doctorFacilityAssignments, doctors, medicalFacilities } from "../../../database/schema";
import { generateId } from "../../../services/id";
import { nowIso } from "../../../services/time";
import type {
  CreateDoctorFacilityAssignmentInput,
  DoctorFacilityAssignment,
  UpdateDoctorFacilityAssignmentInput,
} from "../domain/assignments";
import {
  ConflictError,
  InvalidStateError,
  NotFoundError,
  mapDatabaseError,
} from "../domain/errors";
import {
  FIELD_MAX_LENGTH,
  validateDateRange,
  validateEmail,
  validateMaxLength,
} from "../domain/validation";
import { toDoctorFacilityAssignment } from "./mappers";

function validateAssignmentContactFields(input: {
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
}): void {
  if (input.phone !== undefined && input.phone !== null) {
    validateMaxLength(input.phone, "phone", FIELD_MAX_LENGTH.phone);
  }
  if (input.email !== undefined && input.email !== null) {
    validateEmail(input.email);
  }
  if (input.notes !== undefined && input.notes !== null) {
    validateMaxLength(input.notes, "notes", FIELD_MAX_LENGTH.notes);
  }
}

/**
 * Datenzugriff für `doctor_facility_assignments` (HC-02.4, Auftrag
 * Abschnitt 14). "Aktiv" wird hier — abweichend vom datumsbasierten
 * `isAssignmentActive`-Helfer aus `domain/assignments.ts`, der für
 * Lese-/Filterzwecke gedacht ist — im engeren, strukturellen Sinn von
 * `valid_until IS NULL` (weiterhin offen) verwendet, wenn es um die
 * Primärkennzeichnung geht: Das entspricht exakt der Bedingung des
 * bestehenden partiellen Unique-Index
 * `doctor_facility_assignments_one_active_primary_idx` (HC-02.2) und ist
 * damit eindeutig test- und nachvollziehbar. Eine bereits beendete
 * (geschlossene) Zuordnung kann daher nicht als primär markiert werden.
 * Diese Auslegung ist eine bewusste, im Fortschrittsbericht dokumentierte
 * Entscheidung angesichts der Mehrdeutigkeit des Auftragstexts.
 */
export class DoctorFacilityRepository {
  constructor(private readonly db: AppDb) {}

  assign(input: CreateDoctorFacilityAssignmentInput): DoctorFacilityAssignment {
    validateDateRange(input.validFrom, input.validUntil ?? null, "validFrom", "validUntil");
    validateAssignmentContactFields(input);
    const isPrimary = input.isPrimary ?? false;

    return withTransaction(this.db, (tx) => {
      const doctor = tx.select().from(doctors).where(eq(doctors.id, input.doctorId)).get();
      if (!doctor) {
        throw new NotFoundError("Doctor", input.doctorId);
      }
      if (doctor.archivedAt !== null) {
        throw new InvalidStateError(
          `Doctor with id "${input.doctorId}" is archived and cannot receive a new assignment`,
        );
      }

      const facility = tx
        .select()
        .from(medicalFacilities)
        .where(eq(medicalFacilities.id, input.facilityId))
        .get();
      if (!facility) {
        throw new NotFoundError("MedicalFacility", input.facilityId);
      }
      if (facility.archivedAt !== null) {
        throw new InvalidStateError(
          `MedicalFacility with id "${input.facilityId}" is archived and cannot receive a new assignment`,
        );
      }

      const duplicate = tx
        .select({ id: doctorFacilityAssignments.id })
        .from(doctorFacilityAssignments)
        .where(
          and(
            eq(doctorFacilityAssignments.doctorId, input.doctorId),
            eq(doctorFacilityAssignments.facilityId, input.facilityId),
            eq(doctorFacilityAssignments.validFrom, input.validFrom),
          ),
        )
        .get();
      if (duplicate) {
        throw new ConflictError(
          `Doctor "${input.doctorId}" already has an assignment to facility "${input.facilityId}" starting ${input.validFrom}`,
        );
      }

      const id = generateId();
      const timestamp = nowIso();

      try {
        if (isPrimary) {
          demoteOpenPrimaryAssignments(tx, input.doctorId);
        }

        tx.insert(doctorFacilityAssignments)
          .values({
            id,
            doctorId: input.doctorId,
            facilityId: input.facilityId,
            isPrimary,
            validFrom: input.validFrom,
            validUntil: input.validUntil ?? null,
            phone: input.phone ?? null,
            email: input.email ?? null,
            notes: input.notes ?? null,
            createdAt: timestamp,
            updatedAt: timestamp,
          })
          .run();
      } catch (error) {
        throw mapDatabaseError(error, "DoctorFacilityRepository.assign");
      }

      return this.mustGetById(tx, id);
    });
  }

  getById(id: string): DoctorFacilityAssignment {
    return this.mustGetById(this.db, id);
  }

  update(id: string, input: UpdateDoctorFacilityAssignmentInput): DoctorFacilityAssignment {
    validateAssignmentContactFields(input);
    const existing = this.mustGetById(this.db, id);

    const effectiveValidFrom = input.validFrom ?? existing.validFrom;
    const effectiveValidUntil =
      "validUntil" in input ? (input.validUntil ?? null) : existing.validUntil;
    validateDateRange(effectiveValidFrom, effectiveValidUntil, "validFrom", "validUntil");

    const values: Partial<typeof doctorFacilityAssignments.$inferInsert> = { updatedAt: nowIso() };
    if ("validFrom" in input) values.validFrom = input.validFrom;
    if ("validUntil" in input) values.validUntil = input.validUntil ?? null;
    if ("phone" in input) values.phone = input.phone ?? null;
    if ("email" in input) values.email = input.email ?? null;
    if ("notes" in input) values.notes = input.notes ?? null;

    try {
      this.db
        .update(doctorFacilityAssignments)
        .set(values)
        .where(eq(doctorFacilityAssignments.id, id))
        .run();
    } catch (error) {
      throw mapDatabaseError(error, "DoctorFacilityRepository.update");
    }

    return this.mustGetById(this.db, id);
  }

  /**
   * Beendet eine Zuordnung durch Setzen von `valid_until`, löscht aber nicht
   * (Auftrag Abschnitt 14). Eine bereits beendete Zuordnung erneut zu beenden
   * wird als `InvalidStateError` abgelehnt (konsistent mit der Entscheidung
   * für `DoctorRepository.archive`, siehe Fortschrittsbericht).
   */
  endAssignment(id: string, validUntil: string): DoctorFacilityAssignment {
    const existing = this.mustGetById(this.db, id);
    if (existing.validUntil !== null) {
      throw new InvalidStateError(`Assignment with id "${id}" has already ended`);
    }
    validateDateRange(existing.validFrom, validUntil, "validFrom", "validUntil");

    try {
      this.db
        .update(doctorFacilityAssignments)
        .set({ validUntil, updatedAt: nowIso() })
        .where(eq(doctorFacilityAssignments.id, id))
        .run();
    } catch (error) {
      throw mapDatabaseError(error, "DoctorFacilityRepository.endAssignment");
    }

    return this.mustGetById(this.db, id);
  }

  listForDoctor(doctorId: string): DoctorFacilityAssignment[] {
    const rows = this.db
      .select()
      .from(doctorFacilityAssignments)
      .where(eq(doctorFacilityAssignments.doctorId, doctorId))
      .orderBy(desc(doctorFacilityAssignments.validFrom), asc(doctorFacilityAssignments.id))
      .all();
    return rows.map(toDoctorFacilityAssignment);
  }

  listForFacility(facilityId: string): DoctorFacilityAssignment[] {
    const rows = this.db
      .select()
      .from(doctorFacilityAssignments)
      .where(eq(doctorFacilityAssignments.facilityId, facilityId))
      .orderBy(desc(doctorFacilityAssignments.validFrom), asc(doctorFacilityAssignments.id))
      .all();
    return rows.map(toDoctorFacilityAssignment);
  }

  /**
   * Setzt eine bestehende, weiterhin offene Zuordnung als primär: setzt
   * transaktional zunächst jede andere offene primäre Zuordnung desselben
   * Arztes zurück (siehe Klassenkommentar zur "aktiv"-Definition hier).
   * Eine bereits beendete (geschlossene) Zuordnung kann nicht primär werden.
   */
  setPrimary(id: string): DoctorFacilityAssignment {
    return withTransaction(this.db, (tx) => {
      const row = tx
        .select()
        .from(doctorFacilityAssignments)
        .where(eq(doctorFacilityAssignments.id, id))
        .get();
      if (!row) {
        throw new NotFoundError("DoctorFacilityAssignment", id);
      }
      if (row.validUntil !== null) {
        throw new InvalidStateError(
          `Assignment with id "${id}" has already ended and cannot be primary`,
        );
      }

      try {
        demoteOpenPrimaryAssignments(tx, row.doctorId);
        tx.update(doctorFacilityAssignments)
          .set({ isPrimary: true, updatedAt: nowIso() })
          .where(eq(doctorFacilityAssignments.id, id))
          .run();
      } catch (error) {
        throw mapDatabaseError(error, "DoctorFacilityRepository.setPrimary");
      }

      return this.mustGetById(tx, id);
    });
  }

  private mustGetById(db: AppDb, id: string): DoctorFacilityAssignment {
    const row = db
      .select()
      .from(doctorFacilityAssignments)
      .where(eq(doctorFacilityAssignments.id, id))
      .get();
    if (!row) {
      throw new NotFoundError("DoctorFacilityAssignment", id);
    }
    return toDoctorFacilityAssignment(row);
  }
}

function demoteOpenPrimaryAssignments(db: AppDb, doctorId: string): void {
  db.update(doctorFacilityAssignments)
    .set({ isPrimary: false })
    .where(
      and(
        eq(doctorFacilityAssignments.doctorId, doctorId),
        eq(doctorFacilityAssignments.isPrimary, true),
        // valid_until IS NULL: siehe Klassenkommentar zur "aktiv"-Definition.
        isNull(doctorFacilityAssignments.validUntil),
      ),
    )
    .run();
}
