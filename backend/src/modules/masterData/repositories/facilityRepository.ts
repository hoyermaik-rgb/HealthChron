import { and, asc, desc, eq, exists, like, sql, type SQL } from "drizzle-orm";
import type { AppDb } from "../../../database/connection";
import { withTransaction } from "../../../database/transactions";
import {
  addresses,
  doctorFacilityAssignments,
  medicalFacilities,
  FACILITY_TYPES,
} from "../../../database/schema";
import { generateId } from "../../../services/id";
import { nowIso } from "../../../services/time";
import type { CreateAddressInput } from "../domain/address";
import type {
  CreateFacilityWithAddressInput,
  FacilityFilter,
  FacilitySort,
  FacilityType,
  MedicalFacility,
  UpdateFacilityInput,
} from "../domain/facility";
import {
  InvalidStateError,
  NotFoundError,
  ValidationError,
  mapDatabaseError,
} from "../domain/errors";
import { resolvePageRequest, type PageRequest, type PageResult } from "../domain/pagination";
import {
  FIELD_MAX_LENGTH,
  requireNonEmpty,
  validateCountryCode,
  validateEmail,
  validateMaxLength,
  validateWebsite,
} from "../domain/validation";
import { toMedicalFacility } from "./mappers";

interface FacilityFieldInput {
  name?: string;
  facilityType?: FacilityType;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  notes?: string | null;
}

function validateFacilityType(value: string): asserts value is FacilityType {
  if (!(FACILITY_TYPES as readonly string[]).includes(value)) {
    throw new ValidationError(
      `facilityType must be one of: ${FACILITY_TYPES.join(", ")}, received "${value}"`,
    );
  }
}

function validateFacilityFields(input: FacilityFieldInput): void {
  if (input.name !== undefined) {
    requireNonEmpty(input.name, "name", FIELD_MAX_LENGTH.shortText);
  }
  if (input.facilityType !== undefined) {
    validateFacilityType(input.facilityType);
  }
  if (input.phone !== undefined && input.phone !== null) {
    validateMaxLength(input.phone, "phone", FIELD_MAX_LENGTH.phone);
  }
  if (input.email !== undefined && input.email !== null) {
    validateEmail(input.email);
  }
  if (input.website !== undefined && input.website !== null) {
    validateWebsite(input.website);
  }
  if (input.notes !== undefined && input.notes !== null) {
    validateMaxLength(input.notes, "notes", FIELD_MAX_LENGTH.notes);
  }
}

function validateAddressInput(input: CreateAddressInput): void {
  requireNonEmpty(input.street, "street", FIELD_MAX_LENGTH.shortText);
  requireNonEmpty(input.houseNumber, "houseNumber", FIELD_MAX_LENGTH.houseNumber);
  requireNonEmpty(input.postalCode, "postalCode", FIELD_MAX_LENGTH.postalCode);
  requireNonEmpty(input.city, "city", FIELD_MAX_LENGTH.shortText);
  validateCountryCode(input.countryCode);
  if (input.additionalInformation != null) {
    validateMaxLength(
      input.additionalInformation,
      "additionalInformation",
      FIELD_MAX_LENGTH.additionalInformation,
    );
  }
}

/**
 * Datenzugriff für `medical_facilities` (HC-02.4, Auftrag Abschnitt 12).
 * Physisches Löschen wird nicht angeboten. `createWithAddress` und
 * `replaceAddress` kapseln die einzigen Mehrschrittoperationen dieses
 * Repositories und laufen vollständig transaktional.
 */
export class FacilityRepository {
  constructor(private readonly db: AppDb) {}

  createWithAddress(input: CreateFacilityWithAddressInput): MedicalFacility {
    validateFacilityFields(input.facility);
    if (input.address) {
      validateAddressInput(input.address);
    }

    return withTransaction(this.db, (tx) => {
      let addressId: string | null = null;
      const timestamp = nowIso();

      if (input.address) {
        addressId = generateId();
        try {
          tx.insert(addresses)
            .values({
              id: addressId,
              street: input.address.street,
              houseNumber: input.address.houseNumber,
              postalCode: input.address.postalCode,
              city: input.address.city,
              countryCode: input.address.countryCode,
              additionalInformation: input.address.additionalInformation ?? null,
              latitude: input.address.latitude ?? null,
              longitude: input.address.longitude ?? null,
              createdAt: timestamp,
              updatedAt: timestamp,
            })
            .run();
        } catch (error) {
          throw mapDatabaseError(error, "FacilityRepository.createWithAddress (address)");
        }
      }

      const facilityId = generateId();
      try {
        tx.insert(medicalFacilities)
          .values({
            id: facilityId,
            name: input.facility.name,
            facilityType: input.facility.facilityType,
            addressId,
            phone: input.facility.phone ?? null,
            email: input.facility.email ?? null,
            website: input.facility.website ?? null,
            notes: input.facility.notes ?? null,
            active: true,
            createdAt: timestamp,
            updatedAt: timestamp,
          })
          .run();
      } catch (error) {
        throw mapDatabaseError(error, "FacilityRepository.createWithAddress (facility)");
      }

      const row = tx
        .select()
        .from(medicalFacilities)
        .where(eq(medicalFacilities.id, facilityId))
        .get();
      if (!row) {
        throw new NotFoundError("MedicalFacility", facilityId);
      }
      return toMedicalFacility(row);
    });
  }

  getById(id: string): MedicalFacility {
    const row = this.db.select().from(medicalFacilities).where(eq(medicalFacilities.id, id)).get();
    if (!row) {
      throw new NotFoundError("MedicalFacility", id);
    }
    return toMedicalFacility(row);
  }

  update(id: string, input: UpdateFacilityInput): MedicalFacility {
    validateFacilityFields(input);
    this.getById(id);

    const values: Partial<typeof medicalFacilities.$inferInsert> = { updatedAt: nowIso() };
    if ("name" in input) values.name = input.name;
    if ("facilityType" in input) values.facilityType = input.facilityType;
    if ("phone" in input) values.phone = input.phone ?? null;
    if ("email" in input) values.email = input.email ?? null;
    if ("website" in input) values.website = input.website ?? null;
    if ("notes" in input) values.notes = input.notes ?? null;

    try {
      this.db.update(medicalFacilities).set(values).where(eq(medicalFacilities.id, id)).run();
    } catch (error) {
      throw mapDatabaseError(error, "FacilityRepository.update");
    }

    return this.getById(id);
  }

  /**
   * Legt eine neue Adresse an, hängt die Einrichtung darauf um und löscht die
   * vorherige Adresse nur, wenn keine andere Einrichtung sie mehr referenziert
   * (Auftrag Abschnitt 12). Vollständig transaktional.
   */
  replaceAddress(facilityId: string, address: CreateAddressInput): MedicalFacility {
    validateAddressInput(address);

    return withTransaction(this.db, (tx) => {
      const facility = tx
        .select()
        .from(medicalFacilities)
        .where(eq(medicalFacilities.id, facilityId))
        .get();
      if (!facility) {
        throw new NotFoundError("MedicalFacility", facilityId);
      }

      const previousAddressId = facility.addressId;
      const newAddressId = generateId();
      const timestamp = nowIso();

      try {
        tx.insert(addresses)
          .values({
            id: newAddressId,
            street: address.street,
            houseNumber: address.houseNumber,
            postalCode: address.postalCode,
            city: address.city,
            countryCode: address.countryCode,
            additionalInformation: address.additionalInformation ?? null,
            latitude: address.latitude ?? null,
            longitude: address.longitude ?? null,
            createdAt: timestamp,
            updatedAt: timestamp,
          })
          .run();

        tx.update(medicalFacilities)
          .set({ addressId: newAddressId, updatedAt: timestamp })
          .where(eq(medicalFacilities.id, facilityId))
          .run();

        if (previousAddressId) {
          const stillReferenced = tx
            .select({ id: medicalFacilities.id })
            .from(medicalFacilities)
            .where(eq(medicalFacilities.addressId, previousAddressId))
            .get();
          if (!stillReferenced) {
            tx.delete(addresses).where(eq(addresses.id, previousAddressId)).run();
          }
        }
      } catch (error) {
        throw mapDatabaseError(error, "FacilityRepository.replaceAddress");
      }

      const updated = tx
        .select()
        .from(medicalFacilities)
        .where(eq(medicalFacilities.id, facilityId))
        .get();
      if (!updated) {
        throw new NotFoundError("MedicalFacility", facilityId);
      }
      return toMedicalFacility(updated);
    });
  }

  list(
    filter: FacilityFilter = {},
    sort?: FacilitySort,
    page?: PageRequest,
  ): PageResult<MedicalFacility> {
    const { limit, offset } = resolvePageRequest(page);
    const where = this.buildFacilityWhere(filter);

    const sortColumn =
      sort?.field === "city"
        ? addresses.city
        : sort?.field === "updatedAt"
          ? medicalFacilities.updatedAt
          : sort?.field === "active"
            ? medicalFacilities.active
            : medicalFacilities.name;
    const direction = sort?.direction === "desc" ? desc : asc;

    const totalRow = this.db
      .select({ count: sql<number>`count(*)` })
      .from(medicalFacilities)
      .where(where)
      .get();
    const total = totalRow?.count ?? 0;

    // Immer per LEFT JOIN mit addresses verbunden, damit auch nach Ort
    // sortiert werden kann; die Filter-Bedingungen selbst nutzen bewusst
    // unabhängige EXISTS-Unterabfragen (siehe buildFacilityWhere), da dieselbe
    // where-Klausel auch für die ungejointe total-Zählung oben gilt.
    const rows = this.db
      .select({ facility: medicalFacilities })
      .from(medicalFacilities)
      .leftJoin(addresses, eq(medicalFacilities.addressId, addresses.id))
      .where(where)
      .orderBy(direction(sortColumn), asc(medicalFacilities.id))
      .limit(limit)
      .offset(offset)
      .all();

    return {
      items: rows.map((row) => toMedicalFacility(row.facility)),
      total,
      limit,
      offset,
    };
  }

  /**
   * Archiviert transaktional (analog zu `DoctorRepository.archive`): setzt
   * `archived_at`, `active = false` und `updated_at` konsistent, damit die
   * Datenbank-Prüfung `medical_facilities_archived_implies_inactive`
   * (HC-02.2) stets erfüllt bleibt.
   */
  archive(id: string): MedicalFacility {
    return withTransaction(this.db, (tx) => {
      const row = tx.select().from(medicalFacilities).where(eq(medicalFacilities.id, id)).get();
      if (!row) {
        throw new NotFoundError("MedicalFacility", id);
      }
      if (row.archivedAt !== null) {
        throw new InvalidStateError(`MedicalFacility with id "${id}" is already archived`);
      }

      const timestamp = nowIso();
      try {
        tx.update(medicalFacilities)
          .set({ active: false, archivedAt: timestamp, updatedAt: timestamp })
          .where(eq(medicalFacilities.id, id))
          .run();
      } catch (error) {
        throw mapDatabaseError(error, "FacilityRepository.archive");
      }

      const updated = tx.select().from(medicalFacilities).where(eq(medicalFacilities.id, id)).get();
      if (!updated) {
        throw new NotFoundError("MedicalFacility", id);
      }
      return toMedicalFacility(updated);
    });
  }

  restore(id: string): MedicalFacility {
    return withTransaction(this.db, (tx) => {
      const row = tx.select().from(medicalFacilities).where(eq(medicalFacilities.id, id)).get();
      if (!row) {
        throw new NotFoundError("MedicalFacility", id);
      }
      if (row.archivedAt === null) {
        throw new InvalidStateError(`MedicalFacility with id "${id}" is not archived`);
      }

      const timestamp = nowIso();
      try {
        tx.update(medicalFacilities)
          .set({ active: true, archivedAt: null, updatedAt: timestamp })
          .where(eq(medicalFacilities.id, id))
          .run();
      } catch (error) {
        throw mapDatabaseError(error, "FacilityRepository.restore");
      }

      const updated = tx.select().from(medicalFacilities).where(eq(medicalFacilities.id, id)).get();
      if (!updated) {
        throw new NotFoundError("MedicalFacility", id);
      }
      return toMedicalFacility(updated);
    });
  }

  private buildFacilityWhere(filter: FacilityFilter): SQL | undefined {
    const conditions: SQL[] = [];

    if (filter.active !== undefined) {
      conditions.push(eq(medicalFacilities.active, filter.active));
    }
    if (filter.searchText) {
      conditions.push(like(medicalFacilities.name, `%${filter.searchText}%`));
    }
    if (filter.facilityType) {
      conditions.push(eq(medicalFacilities.facilityType, filter.facilityType));
    }
    if (filter.city || filter.postalCode) {
      const addressConditions: SQL[] = [];
      if (filter.city) {
        addressConditions.push(like(addresses.city, `%${filter.city}%`));
      }
      if (filter.postalCode) {
        addressConditions.push(like(addresses.postalCode, `%${filter.postalCode}%`));
      }
      conditions.push(
        exists(
          this.db
            .select({ one: sql`1` })
            .from(addresses)
            .where(and(eq(addresses.id, medicalFacilities.addressId), ...addressConditions)),
        ),
      );
    }
    if (filter.doctorId) {
      const doctorId = filter.doctorId;
      conditions.push(
        exists(
          this.db
            .select({ one: sql`1` })
            .from(doctorFacilityAssignments)
            .where(
              and(
                eq(doctorFacilityAssignments.facilityId, medicalFacilities.id),
                eq(doctorFacilityAssignments.doctorId, doctorId),
              ),
            ),
        ),
      );
    }

    return conditions.length > 0 ? and(...conditions) : undefined;
  }
}
