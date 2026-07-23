import { and, asc, desc, eq, like, sql, type SQL } from "drizzle-orm";
import type { AppDb } from "../../../database/connection";
import { addresses, medicalFacilities } from "../../../database/schema";
import { generateId } from "../../../services/id";
import { nowIso } from "../../../services/time";
import type {
  Address,
  AddressFilter,
  AddressSort,
  CreateAddressInput,
  UpdateAddressInput,
} from "../domain/address";
import { NotFoundError, ReferenceInUseError, mapDatabaseError } from "../domain/errors";
import { resolvePageRequest, type PageRequest, type PageResult } from "../domain/pagination";
import {
  FIELD_MAX_LENGTH,
  requireNonEmpty,
  validateCountryCode,
  validateMaxLength,
} from "../domain/validation";
import { toAddress } from "./mappers";

interface AddressFieldInput {
  street?: string;
  houseNumber?: string;
  postalCode?: string;
  city?: string;
  countryCode?: string;
  additionalInformation?: string | null;
}

function validateAddressFields(input: AddressFieldInput): void {
  if (input.street !== undefined) {
    requireNonEmpty(input.street, "street", FIELD_MAX_LENGTH.shortText);
  }
  if (input.houseNumber !== undefined) {
    requireNonEmpty(input.houseNumber, "houseNumber", FIELD_MAX_LENGTH.houseNumber);
  }
  if (input.postalCode !== undefined) {
    requireNonEmpty(input.postalCode, "postalCode", FIELD_MAX_LENGTH.postalCode);
  }
  if (input.city !== undefined) {
    requireNonEmpty(input.city, "city", FIELD_MAX_LENGTH.shortText);
  }
  if (input.countryCode !== undefined) {
    validateCountryCode(input.countryCode);
  }
  if (input.additionalInformation !== undefined && input.additionalInformation !== null) {
    validateMaxLength(
      input.additionalInformation,
      "additionalInformation",
      FIELD_MAX_LENGTH.additionalInformation,
    );
  }
}

/**
 * Datenzugriff für `addresses` (HC-02.4, Auftrag Abschnitt 9). Adressen
 * werden nicht archiviert; physisches Löschen ist nur zulässig, solange keine
 * Einrichtung sie referenziert (siehe `docs/specs/Stammdaten.md`,
 * "Archivierung und Löschung").
 */
export class AddressRepository {
  constructor(private readonly db: AppDb) {}

  create(input: CreateAddressInput): Address {
    validateAddressFields(input);
    const id = generateId();
    const timestamp = nowIso();

    try {
      this.db
        .insert(addresses)
        .values({
          id,
          street: input.street,
          houseNumber: input.houseNumber,
          postalCode: input.postalCode,
          city: input.city,
          countryCode: input.countryCode,
          additionalInformation: input.additionalInformation ?? null,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
          createdAt: timestamp,
          updatedAt: timestamp,
        })
        .run();
    } catch (error) {
      throw mapDatabaseError(error, "AddressRepository.create");
    }

    return this.getById(id);
  }

  getById(id: string): Address {
    const row = this.db.select().from(addresses).where(eq(addresses.id, id)).get();
    if (!row) {
      throw new NotFoundError("Address", id);
    }
    return toAddress(row);
  }

  update(id: string, input: UpdateAddressInput): Address {
    validateAddressFields(input);
    this.getById(id);

    const values: Partial<typeof addresses.$inferInsert> = { updatedAt: nowIso() };
    if ("street" in input) values.street = input.street;
    if ("houseNumber" in input) values.houseNumber = input.houseNumber;
    if ("postalCode" in input) values.postalCode = input.postalCode;
    if ("city" in input) values.city = input.city;
    if ("countryCode" in input) values.countryCode = input.countryCode;
    if ("additionalInformation" in input) {
      values.additionalInformation = input.additionalInformation ?? null;
    }
    if ("latitude" in input) values.latitude = input.latitude ?? null;
    if ("longitude" in input) values.longitude = input.longitude ?? null;

    try {
      this.db.update(addresses).set(values).where(eq(addresses.id, id)).run();
    } catch (error) {
      throw mapDatabaseError(error, "AddressRepository.update");
    }

    return this.getById(id);
  }

  list(filter: AddressFilter = {}, sort?: AddressSort, page?: PageRequest): PageResult<Address> {
    const { limit, offset } = resolvePageRequest(page);
    const where = buildAddressWhere(filter);

    const sortColumn =
      sort?.field === "city"
        ? addresses.city
        : sort?.field === "postalCode"
          ? addresses.postalCode
          : addresses.updatedAt;
    const direction = sort?.direction === "desc" ? desc : asc;

    const totalRow = this.db
      .select({ count: sql<number>`count(*)` })
      .from(addresses)
      .where(where)
      .get();
    const total = totalRow?.count ?? 0;

    const rows = this.db
      .select()
      .from(addresses)
      .where(where)
      .orderBy(direction(sortColumn), asc(addresses.id))
      .limit(limit)
      .offset(offset)
      .all();

    return { items: rows.map(toAddress), total, limit, offset };
  }

  /**
   * Löscht eine Adresse nur, wenn keine Einrichtung sie referenziert.
   * Prüft dies explizit vor dem Löschversuch (deterministisch, statt sich auf
   * den abgefangenen FK-Fehler zu verlassen), siehe Auftrag Abschnitt 9.
   */
  deleteIfUnused(id: string): void {
    this.getById(id);

    const referencingFacility = this.db
      .select({ id: medicalFacilities.id })
      .from(medicalFacilities)
      .where(eq(medicalFacilities.addressId, id))
      .get();
    if (referencingFacility) {
      throw new ReferenceInUseError(
        `Address with id "${id}" is still referenced by a medical facility`,
      );
    }

    try {
      this.db.delete(addresses).where(eq(addresses.id, id)).run();
    } catch (error) {
      throw mapDatabaseError(error, "AddressRepository.deleteIfUnused");
    }
  }
}

function buildAddressWhere(filter: AddressFilter): SQL | undefined {
  const conditions: SQL[] = [];
  if (filter.city) {
    conditions.push(like(addresses.city, `%${filter.city}%`));
  }
  if (filter.postalCode) {
    conditions.push(like(addresses.postalCode, `%${filter.postalCode}%`));
  }
  if (filter.countryCode) {
    conditions.push(eq(addresses.countryCode, filter.countryCode));
  }
  return conditions.length > 0 ? and(...conditions) : undefined;
}
