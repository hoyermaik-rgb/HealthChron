import { eq } from "drizzle-orm";
import { describe, it, expect, afterEach } from "vitest";
import { createMigratedTestDatabase } from "../helpers/testDatabase";
import { FacilityRepository } from "../../../src/modules/masterData/repositories/facilityRepository";
import { AddressRepository } from "../../../src/modules/masterData/repositories/addressRepository";
import { medicalFacilities } from "../../../src/database/schema";
import { generateId } from "../../../src/services/id";
import { nowIso } from "../../../src/services/time";
import {
  InvalidStateError,
  NotFoundError,
  ValidationError,
} from "../../../src/modules/masterData/domain/errors";
import type { CreateAddressInput } from "../../../src/modules/masterData/domain/address";

function sampleAddress(overrides: Partial<CreateAddressInput> = {}): CreateAddressInput {
  return {
    street: "Marktplatz",
    houseNumber: "1",
    postalCode: "10115",
    city: "Berlin",
    countryCode: "DE",
    ...overrides,
  };
}

describe("FacilityRepository", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  function repo(): FacilityRepository {
    return new FacilityRepository(handle!.db);
  }

  it("creates a facility without an address", () => {
    handle = createMigratedTestDatabase();
    const created = repo().createWithAddress({
      facility: { name: "Praxis am Markt", facilityType: "arztpraxis" },
    });

    expect(created.addressId).toBeNull();
    expect(created.active).toBe(true);
  });

  it("creates a facility with an address transactionally", () => {
    handle = createMigratedTestDatabase();
    const created = repo().createWithAddress({
      facility: { name: "Praxis am Markt", facilityType: "arztpraxis" },
      address: sampleAddress(),
    });

    expect(created.addressId).toBeTruthy();
    const address = new AddressRepository(handle.db).getById(created.addressId!);
    expect(address.city).toBe("Berlin");
  });

  it("rolls back the entire operation when the facility insert fails after the address insert", () => {
    handle = createMigratedTestDatabase();
    const addressCountBefore = new AddressRepository(handle.db).list().total;

    expect(() =>
      repo().createWithAddress({
        facility: { name: "Praxis am Markt", facilityType: "not_a_real_type" as never },
        address: sampleAddress(),
      }),
    ).toThrow(ValidationError);

    expect(new AddressRepository(handle.db).list().total).toBe(addressCountBefore);
  });

  it("rejects an empty name", () => {
    handle = createMigratedTestDatabase();
    expect(() =>
      repo().createWithAddress({ facility: { name: "   ", facilityType: "arztpraxis" } }),
    ).toThrow(ValidationError);
  });

  it("rejects a facilityType outside the controlled value list", () => {
    handle = createMigratedTestDatabase();
    expect(() =>
      repo().createWithAddress({
        facility: { name: "Praxis", facilityType: "not_a_real_type" as never },
      }),
    ).toThrow(ValidationError);
  });

  it("rejects an implausible email or website", () => {
    handle = createMigratedTestDatabase();
    expect(() =>
      repo().createWithAddress({
        facility: { name: "Praxis", facilityType: "arztpraxis", email: "not-an-email" },
      }),
    ).toThrow(ValidationError);
    expect(() =>
      repo().createWithAddress({
        facility: { name: "Praxis", facilityType: "arztpraxis", website: "not a url" },
      }),
    ).toThrow(ValidationError);
  });

  it("throws NotFoundError for an unknown id", () => {
    handle = createMigratedTestDatabase();
    expect(() => repo().getById("unknown-id")).toThrow(NotFoundError);
  });

  it("updates only the provided fields", () => {
    handle = createMigratedTestDatabase();
    const created = repo().createWithAddress({
      facility: { name: "Praxis am Markt", facilityType: "arztpraxis" },
    });

    const updated = repo().update(created.id, { name: "Praxis am Neuen Markt" });
    expect(updated.name).toBe("Praxis am Neuen Markt");
    expect(updated.facilityType).toBe("arztpraxis");
  });

  it("replaces the address: creates a new one and drops the old, unused one", () => {
    handle = createMigratedTestDatabase();
    const created = repo().createWithAddress({
      facility: { name: "Praxis am Markt", facilityType: "arztpraxis" },
      address: sampleAddress(),
    });
    const oldAddressId = created.addressId!;

    const updated = repo().replaceAddress(created.id, sampleAddress({ city: "Hamburg" }));

    expect(updated.addressId).not.toBe(oldAddressId);
    expect(new AddressRepository(handle.db).getById(updated.addressId!).city).toBe("Hamburg");
    expect(() => new AddressRepository(handle.db).getById(oldAddressId)).toThrow(NotFoundError);
  });

  it("keeps the old address when another facility still references it", () => {
    handle = createMigratedTestDatabase();
    const facilityA = repo().createWithAddress({
      facility: { name: "Praxis A", facilityType: "arztpraxis" },
      address: sampleAddress(),
    });
    const sharedAddressId = facilityA.addressId!;

    // The repository's own API never lets two facilities share one address
    // row (createWithAddress/replaceAddress always create a fresh row) — to
    // exercise the defensive "still referenced elsewhere" branch in
    // replaceAddress, a second facility is inserted directly against the
    // schema, referencing the same address row.
    const timestamp = nowIso();
    handle.db
      .insert(medicalFacilities)
      .values({
        id: generateId(),
        name: "Praxis B (manuell verknüpft)",
        facilityType: "arztpraxis",
        addressId: sharedAddressId,
        active: true,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();

    repo().replaceAddress(facilityA.id, sampleAddress({ city: "Hamburg" }));

    expect(() => new AddressRepository(handle.db).getById(sharedAddressId)).not.toThrow();
    const stillReferencing = handle.db
      .select()
      .from(medicalFacilities)
      .where(eq(medicalFacilities.addressId, sharedAddressId))
      .all();
    expect(stillReferencing).toHaveLength(1);
    expect(stillReferencing[0]!.name).toBe("Praxis B (manuell verknüpft)");
  });

  it("archives a facility: sets archivedAt, active=false", () => {
    handle = createMigratedTestDatabase();
    const created = repo().createWithAddress({
      facility: { name: "Praxis am Markt", facilityType: "arztpraxis" },
    });

    const archived = repo().archive(created.id);
    expect(archived.active).toBe(false);
    expect(archived.archivedAt).not.toBeNull();
  });

  it("rejects archiving an already archived facility", () => {
    handle = createMigratedTestDatabase();
    const created = repo().createWithAddress({
      facility: { name: "Praxis am Markt", facilityType: "arztpraxis" },
    });
    repo().archive(created.id);
    expect(() => repo().archive(created.id)).toThrow(InvalidStateError);
  });

  it("restores an archived facility", () => {
    handle = createMigratedTestDatabase();
    const created = repo().createWithAddress({
      facility: { name: "Praxis am Markt", facilityType: "arztpraxis" },
    });
    repo().archive(created.id);
    const restored = repo().restore(created.id);
    expect(restored.active).toBe(true);
    expect(restored.archivedAt).toBeNull();
  });

  it("filters by facilityType and city", () => {
    handle = createMigratedTestDatabase();
    repo().createWithAddress({
      facility: { name: "Praxis am Markt", facilityType: "arztpraxis" },
      address: sampleAddress({ city: "Berlin" }),
    });
    repo().createWithAddress({
      facility: { name: "Labor Nord", facilityType: "labor" },
      address: sampleAddress({ city: "Hamburg" }),
    });

    expect(repo().list({ facilityType: "labor" }).total).toBe(1);
    expect(repo().list({ city: "Berlin" }).total).toBe(1);
    expect(repo().list({ searchText: "Markt" }).total).toBe(1);
  });
});
