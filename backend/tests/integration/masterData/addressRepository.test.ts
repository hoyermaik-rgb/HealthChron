import { describe, it, expect, afterEach } from "vitest";
import { createMigratedTestDatabase } from "../helpers/testDatabase";
import { AddressRepository } from "../../../src/modules/masterData/repositories/addressRepository";
import { FacilityRepository } from "../../../src/modules/masterData/repositories/facilityRepository";
import {
  NotFoundError,
  ReferenceInUseError,
  ValidationError,
} from "../../../src/modules/masterData/domain/errors";
import type { CreateAddressInput } from "../../../src/modules/masterData/domain/address";

function sampleAddress(overrides: Partial<CreateAddressInput> = {}): CreateAddressInput {
  return {
    street: "Beispielweg",
    houseNumber: "12b",
    postalCode: "10115",
    city: "Berlin",
    countryCode: "DE",
    ...overrides,
  };
}

describe("AddressRepository", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  function repo(): AddressRepository {
    return new AddressRepository(handle!.db);
  }

  it("creates and reads an address", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create(sampleAddress());

    expect(created.id).toBeTruthy();
    expect(created.street).toBe("Beispielweg");
    expect(created.houseNumber).toBe("12b");
    expect(created.postalCode).toBe("10115");
    expect(created.additionalInformation).toBeNull();
    expect(created.latitude).toBeNull();

    const fetched = repo().getById(created.id);
    expect(fetched).toEqual(created);
  });

  it("preserves a house number containing letters and a postal code with a leading zero", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create(sampleAddress({ houseNumber: "3-5a", postalCode: "01067" }));

    expect(created.houseNumber).toBe("3-5a");
    expect(created.postalCode).toBe("01067");
  });

  it("throws NotFoundError for an unknown id", () => {
    handle = createMigratedTestDatabase();
    expect(() => repo().getById("unknown-id")).toThrow(NotFoundError);
  });

  it("rejects creating an address with an empty street", () => {
    handle = createMigratedTestDatabase();
    expect(() => repo().create(sampleAddress({ street: "   " }))).toThrow(ValidationError);
  });

  it("rejects creating an address with an invalid country code", () => {
    handle = createMigratedTestDatabase();
    expect(() => repo().create(sampleAddress({ countryCode: "DEU" }))).toThrow(ValidationError);
  });

  it("updates only the provided fields", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create(sampleAddress());

    const updated = repo().update(created.id, { city: "München" });

    expect(updated.city).toBe("München");
    expect(updated.street).toBe(created.street);
    expect(updated.postalCode).toBe(created.postalCode);
    expect(updated.updatedAt >= created.updatedAt).toBe(true);
  });

  it("allows clearing an optional field by explicitly setting it to null", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create(sampleAddress({ additionalInformation: "Hinterhof" }));
    expect(created.additionalInformation).toBe("Hinterhof");

    const updated = repo().update(created.id, { additionalInformation: null });
    expect(updated.additionalInformation).toBeNull();
  });

  it("throws NotFoundError when updating an unknown address", () => {
    handle = createMigratedTestDatabase();
    expect(() => repo().update("unknown-id", { city: "Hamburg" })).toThrow(NotFoundError);
  });

  it("filters by city, postal code and country code", () => {
    handle = createMigratedTestDatabase();
    repo().create(sampleAddress({ city: "Berlin", postalCode: "10115" }));
    repo().create(sampleAddress({ city: "München", postalCode: "80331" }));
    repo().create(sampleAddress({ city: "Berlin", postalCode: "10117", countryCode: "AT" }));

    const byCity = repo().list({ city: "Berlin" });
    expect(byCity.total).toBe(2);

    const byPostalCode = repo().list({ postalCode: "10115" });
    expect(byPostalCode.total).toBe(1);

    const byCountry = repo().list({ countryCode: "AT" });
    expect(byCountry.total).toBe(1);
  });

  it("sorts and paginates results stably", () => {
    handle = createMigratedTestDatabase();
    repo().create(sampleAddress({ city: "Charlie-Stadt" }));
    repo().create(sampleAddress({ city: "Alpha-Stadt" }));
    repo().create(sampleAddress({ city: "Bravo-Stadt" }));

    const page1 = repo().list({}, { field: "city", direction: "asc" }, { limit: 2, offset: 0 });
    expect(page1.items.map((a) => a.city)).toEqual(["Alpha-Stadt", "Bravo-Stadt"]);
    expect(page1.total).toBe(3);

    const page2 = repo().list({}, { field: "city", direction: "asc" }, { limit: 2, offset: 2 });
    expect(page2.items.map((a) => a.city)).toEqual(["Charlie-Stadt"]);
  });

  it("rejects an invalid pagination request", () => {
    handle = createMigratedTestDatabase();
    expect(() => repo().list({}, undefined, { limit: -1 })).toThrow(ValidationError);
  });

  it("deletes an unused address", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create(sampleAddress());

    repo().deleteIfUnused(created.id);

    expect(() => repo().getById(created.id)).toThrow(NotFoundError);
  });

  it("refuses to delete an address still referenced by a facility", () => {
    handle = createMigratedTestDatabase();
    const facility = new FacilityRepository(handle.db).createWithAddress({
      facility: { name: "Praxis am Markt", facilityType: "arztpraxis" },
      address: sampleAddress(),
    });

    expect(() => repo().deleteIfUnused(facility.addressId!)).toThrow(ReferenceInUseError);
    expect(() => repo().getById(facility.addressId!)).not.toThrow();
  });

  it("throws NotFoundError when deleting an unknown address", () => {
    handle = createMigratedTestDatabase();
    expect(() => repo().deleteIfUnused("unknown-id")).toThrow(NotFoundError);
  });
});
