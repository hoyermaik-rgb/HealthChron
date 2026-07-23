import { and, asc, desc, eq, exists, like, or, sql, type SQL } from "drizzle-orm";
import type { AppDb } from "../../../database/connection";
import { withTransaction } from "../../../database/transactions";
import {
  addresses,
  doctorFacilityAssignments,
  doctorSpecialties,
  doctors,
  medicalFacilities,
  specialties,
} from "../../../database/schema";
import { generateId } from "../../../services/id";
import { nowIso } from "../../../services/time";
import type {
  CreateDoctorInput,
  Doctor,
  DoctorDetails,
  DoctorFilter,
  DoctorSort,
  UpdateDoctorInput,
} from "../domain/doctor";
import { InvalidStateError, NotFoundError, mapDatabaseError } from "../domain/errors";
import { resolvePageRequest, type PageRequest, type PageResult } from "../domain/pagination";
import {
  FIELD_MAX_LENGTH,
  requireNonEmpty,
  validateEmail,
  validateMaxLength,
  validateUiColor,
} from "../domain/validation";
import { toDoctor, toDoctorFacilityAssignment, toSpecialty } from "./mappers";

interface DoctorFieldInput {
  title?: string | null;
  firstName?: string;
  lastName?: string;
  displayName?: string | null;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
  uiColor?: string | null;
}

function validateDoctorFields(input: DoctorFieldInput): void {
  if (input.title !== undefined && input.title !== null) {
    validateMaxLength(input.title, "title", FIELD_MAX_LENGTH.shortText);
  }
  if (input.firstName !== undefined) {
    requireNonEmpty(input.firstName, "firstName", FIELD_MAX_LENGTH.shortText);
  }
  if (input.lastName !== undefined) {
    requireNonEmpty(input.lastName, "lastName", FIELD_MAX_LENGTH.shortText);
  }
  if (input.displayName !== undefined && input.displayName !== null) {
    validateMaxLength(input.displayName, "displayName", FIELD_MAX_LENGTH.shortText);
  }
  if (input.phone !== undefined && input.phone !== null) {
    validateMaxLength(input.phone, "phone", FIELD_MAX_LENGTH.phone);
  }
  if (input.email !== undefined && input.email !== null) {
    validateEmail(input.email);
  }
  if (input.notes !== undefined && input.notes !== null) {
    validateMaxLength(input.notes, "notes", FIELD_MAX_LENGTH.notes);
  }
  if (input.uiColor !== undefined && input.uiColor !== null) {
    validateUiColor(input.uiColor);
  }
}

/**
 * Datenzugriff für `doctors` (HC-02.4, Auftrag Abschnitt 11). Physisches
 * Löschen wird nicht angeboten; Archivierung setzt `archived_at`,
 * `active = false` und `updated_at` transaktional konsistent.
 */
export class DoctorRepository {
  constructor(private readonly db: AppDb) {}

  create(input: CreateDoctorInput): Doctor {
    validateDoctorFields(input);
    const id = generateId();
    const timestamp = nowIso();

    try {
      this.db
        .insert(doctors)
        .values({
          id,
          title: input.title ?? null,
          firstName: input.firstName,
          lastName: input.lastName,
          displayName: input.displayName ?? null,
          phone: input.phone ?? null,
          email: input.email ?? null,
          notes: input.notes ?? null,
          uiColor: input.uiColor ?? null,
          active: true,
          createdAt: timestamp,
          updatedAt: timestamp,
        })
        .run();
    } catch (error) {
      throw mapDatabaseError(error, "DoctorRepository.create");
    }

    return this.getById(id);
  }

  getById(id: string): Doctor {
    const row = this.db.select().from(doctors).where(eq(doctors.id, id)).get();
    if (!row) {
      throw new NotFoundError("Doctor", id);
    }
    return toDoctor(row);
  }

  update(id: string, input: UpdateDoctorInput): Doctor {
    validateDoctorFields(input);
    this.getById(id);

    const values: Partial<typeof doctors.$inferInsert> = { updatedAt: nowIso() };
    if ("title" in input) values.title = input.title ?? null;
    if ("firstName" in input) values.firstName = input.firstName;
    if ("lastName" in input) values.lastName = input.lastName;
    if ("displayName" in input) values.displayName = input.displayName ?? null;
    if ("phone" in input) values.phone = input.phone ?? null;
    if ("email" in input) values.email = input.email ?? null;
    if ("notes" in input) values.notes = input.notes ?? null;
    if ("uiColor" in input) values.uiColor = input.uiColor ?? null;

    try {
      this.db.update(doctors).set(values).where(eq(doctors.id, id)).run();
    } catch (error) {
      throw mapDatabaseError(error, "DoctorRepository.update");
    }

    return this.getById(id);
  }

  list(filter: DoctorFilter = {}, sort?: DoctorSort, page?: PageRequest): PageResult<Doctor> {
    const { limit, offset } = resolvePageRequest(page);
    const where = this.buildDoctorWhere(filter);

    const sortColumn =
      sort?.field === "firstName"
        ? doctors.firstName
        : sort?.field === "updatedAt"
          ? doctors.updatedAt
          : sort?.field === "active"
            ? doctors.active
            : doctors.lastName;
    const direction = sort?.direction === "desc" ? desc : asc;

    const totalRow = this.db
      .select({ count: sql<number>`count(*)` })
      .from(doctors)
      .where(where)
      .get();
    const total = totalRow?.count ?? 0;

    const rows = this.db
      .select()
      .from(doctors)
      .where(where)
      .orderBy(direction(sortColumn), asc(doctors.id))
      .limit(limit)
      .offset(offset)
      .all();

    return { items: rows.map(toDoctor), total, limit, offset };
  }

  /**
   * Archiviert transaktional: `archived_at`, `active = false`, `updated_at`
   * werden konsistent innerhalb einer Transaktion gesetzt (Auftrag
   * Abschnitt 11 und 15). Eine erneute Archivierung eines bereits
   * archivierten Arztes wird als `InvalidStateError` abgelehnt (siehe
   * Auftrag Abschnitt 7 zur Archivierung eines bereits archivierten
   * Datensatzes: hier bewusst nicht idempotent, da eine zweite Archivierung
   * meist ein Anwendungsfehler ist und nicht stillschweigend übergangen
   * werden soll).
   */
  archive(id: string): Doctor {
    return withTransaction(this.db, (tx) => {
      const row = tx.select().from(doctors).where(eq(doctors.id, id)).get();
      if (!row) {
        throw new NotFoundError("Doctor", id);
      }
      if (row.archivedAt !== null) {
        throw new InvalidStateError(`Doctor with id "${id}" is already archived`);
      }

      const timestamp = nowIso();
      try {
        tx.update(doctors)
          .set({ active: false, archivedAt: timestamp, updatedAt: timestamp })
          .where(eq(doctors.id, id))
          .run();
      } catch (error) {
        throw mapDatabaseError(error, "DoctorRepository.archive");
      }

      const updated = tx.select().from(doctors).where(eq(doctors.id, id)).get();
      if (!updated) {
        throw new NotFoundError("Doctor", id);
      }
      return toDoctor(updated);
    });
  }

  restore(id: string): Doctor {
    return withTransaction(this.db, (tx) => {
      const row = tx.select().from(doctors).where(eq(doctors.id, id)).get();
      if (!row) {
        throw new NotFoundError("Doctor", id);
      }
      if (row.archivedAt === null) {
        throw new InvalidStateError(`Doctor with id "${id}" is not archived`);
      }

      const timestamp = nowIso();
      try {
        tx.update(doctors)
          .set({ active: true, archivedAt: null, updatedAt: timestamp })
          .where(eq(doctors.id, id))
          .run();
      } catch (error) {
        throw mapDatabaseError(error, "DoctorRepository.restore");
      }

      const updated = tx.select().from(doctors).where(eq(doctors.id, id)).get();
      if (!updated) {
        throw new NotFoundError("Doctor", id);
      }
      return toDoctor(updated);
    });
  }

  /**
   * Liefert einen Arzt zusammen mit seinen Fachrichtungen (inklusive
   * Primärkennzeichnung) und allen Einrichtungszuordnungen (aktiv und
   * historisch), siehe Auftrag Abschnitt 11.
   */
  getDetails(id: string): DoctorDetails {
    const doctor = this.getById(id);

    const specialtyRows = this.db
      .select({ specialty: specialties, isPrimary: doctorSpecialties.isPrimary })
      .from(doctorSpecialties)
      .innerJoin(specialties, eq(doctorSpecialties.specialtyId, specialties.id))
      .where(eq(doctorSpecialties.doctorId, id))
      .all();

    const assignmentRows = this.db
      .select()
      .from(doctorFacilityAssignments)
      .where(eq(doctorFacilityAssignments.doctorId, id))
      .all();

    return {
      ...doctor,
      specialties: specialtyRows.map((row) => ({
        specialty: toSpecialty(row.specialty),
        isPrimary: row.isPrimary,
      })),
      facilityAssignments: assignmentRows.map(toDoctorFacilityAssignment),
    };
  }

  private buildDoctorWhere(filter: DoctorFilter): SQL | undefined {
    const conditions: SQL[] = [];

    if (filter.active !== undefined) {
      conditions.push(eq(doctors.active, filter.active));
    }
    if (filter.searchText) {
      const text = `%${filter.searchText}%`;
      const searchCondition = or(
        like(doctors.firstName, text),
        like(doctors.lastName, text),
        like(doctors.displayName, text),
      );
      if (searchCondition) {
        conditions.push(searchCondition);
      }
    }
    if (filter.specialtyId) {
      const specialtyId = filter.specialtyId;
      conditions.push(
        exists(
          this.db
            .select({ one: sql`1` })
            .from(doctorSpecialties)
            .where(
              and(
                eq(doctorSpecialties.doctorId, doctors.id),
                eq(doctorSpecialties.specialtyId, specialtyId),
              ),
            ),
        ),
      );
    }
    if (filter.facilityId) {
      const facilityId = filter.facilityId;
      conditions.push(
        exists(
          this.db
            .select({ one: sql`1` })
            .from(doctorFacilityAssignments)
            .where(
              and(
                eq(doctorFacilityAssignments.doctorId, doctors.id),
                eq(doctorFacilityAssignments.facilityId, facilityId),
              ),
            ),
        ),
      );
    }
    if (filter.city) {
      const city = `%${filter.city}%`;
      conditions.push(
        exists(
          this.db
            .select({ one: sql`1` })
            .from(doctorFacilityAssignments)
            .innerJoin(
              medicalFacilities,
              eq(doctorFacilityAssignments.facilityId, medicalFacilities.id),
            )
            .innerJoin(addresses, eq(medicalFacilities.addressId, addresses.id))
            .where(
              and(eq(doctorFacilityAssignments.doctorId, doctors.id), like(addresses.city, city)),
            ),
        ),
      );
    }

    return conditions.length > 0 ? and(...conditions) : undefined;
  }
}
