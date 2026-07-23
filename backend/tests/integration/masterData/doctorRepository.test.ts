import { describe, it, expect, afterEach } from "vitest";
import { createMigratedTestDatabase } from "../helpers/testDatabase";
import { DoctorRepository } from "../../../src/modules/masterData/repositories/doctorRepository";
import { SpecialtyRepository } from "../../../src/modules/masterData/repositories/specialtyRepository";
import { DoctorSpecialtyRepository } from "../../../src/modules/masterData/repositories/doctorSpecialtyRepository";
import { FacilityRepository } from "../../../src/modules/masterData/repositories/facilityRepository";
import { DoctorFacilityRepository } from "../../../src/modules/masterData/repositories/doctorFacilityRepository";
import {
  InvalidStateError,
  NotFoundError,
  ValidationError,
} from "../../../src/modules/masterData/domain/errors";

describe("DoctorRepository", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  function repo(): DoctorRepository {
    return new DoctorRepository(handle!.db);
  }

  it("creates and reads a doctor", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create({ firstName: "Max", lastName: "Muster" });

    expect(created.id).toBeTruthy();
    expect(created.active).toBe(true);
    expect(created.archivedAt).toBeNull();
    expect(created.displayName).toBeNull();
    expect(created.effectiveDisplayName).toBe("Max Muster");
  });

  it("derives effectiveDisplayName from title/firstName/lastName when displayName is unset", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create({ title: "Dr.", firstName: "Max", lastName: "Muster" });
    expect(created.effectiveDisplayName).toBe("Dr. Max Muster");
  });

  it("prefers an explicit displayName over the derived one", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create({
      title: "Dr.",
      firstName: "Max",
      lastName: "Muster",
      displayName: "Dr. M. Muster",
    });
    expect(created.displayName).toBe("Dr. M. Muster");
    expect(created.effectiveDisplayName).toBe("Dr. M. Muster");
  });

  it("rejects an empty first or last name", () => {
    handle = createMigratedTestDatabase();
    expect(() => repo().create({ firstName: "   ", lastName: "Muster" })).toThrow(ValidationError);
    expect(() => repo().create({ firstName: "Max", lastName: "" })).toThrow(ValidationError);
  });

  it("rejects an implausible email", () => {
    handle = createMigratedTestDatabase();
    expect(() =>
      repo().create({ firstName: "Max", lastName: "Muster", email: "not-an-email" }),
    ).toThrow(ValidationError);
  });

  it("rejects an implausible ui color", () => {
    handle = createMigratedTestDatabase();
    expect(() => repo().create({ firstName: "Max", lastName: "Muster", uiColor: "blue" })).toThrow(
      ValidationError,
    );
  });

  it("throws NotFoundError for an unknown id", () => {
    handle = createMigratedTestDatabase();
    expect(() => repo().getById("unknown-id")).toThrow(NotFoundError);
  });

  it("updates only the provided fields", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create({ firstName: "Max", lastName: "Muster", phone: "0123" });
    const updated = repo().update(created.id, { lastName: "Mustermann" });

    expect(updated.lastName).toBe("Mustermann");
    expect(updated.firstName).toBe("Max");
    expect(updated.phone).toBe("0123");
  });

  it("does not expose createdAt/updatedAt/id as writable input fields", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create({ firstName: "Max", lastName: "Muster" });
    // TypeScript already prevents this at compile time; this test documents
    // the runtime behaviour that id/timestamps are always server-generated.
    expect(created.id).not.toBe("");
    expect(created.createdAt).toBe(created.updatedAt);
  });

  it("archives a doctor: sets archivedAt, active=false, updatedAt", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create({ firstName: "Max", lastName: "Muster" });

    const archived = repo().archive(created.id);

    expect(archived.active).toBe(false);
    expect(archived.archivedAt).not.toBeNull();
    expect(archived.updatedAt >= created.updatedAt).toBe(true);
  });

  it("rejects archiving an already archived doctor", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create({ firstName: "Max", lastName: "Muster" });
    repo().archive(created.id);

    expect(() => repo().archive(created.id)).toThrow(InvalidStateError);
  });

  it("restores an archived doctor", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create({ firstName: "Max", lastName: "Muster" });
    repo().archive(created.id);

    const restored = repo().restore(created.id);

    expect(restored.active).toBe(true);
    expect(restored.archivedAt).toBeNull();
  });

  it("rejects restoring a doctor that is not archived", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create({ firstName: "Max", lastName: "Muster" });
    expect(() => repo().restore(created.id)).toThrow(InvalidStateError);
  });

  it("does not offer physical deletion", () => {
    handle = createMigratedTestDatabase();
    const doctorRepo = repo() as unknown as Record<string, unknown>;
    expect(doctorRepo["delete"]).toBeUndefined();
    expect(doctorRepo["remove"]).toBeUndefined();
  });

  it("filters by active state and search text across first/last/display name", () => {
    handle = createMigratedTestDatabase();
    const active = repo().create({ firstName: "Max", lastName: "Muster" });
    const archived = repo().create({ firstName: "Erika", lastName: "Beispiel" });
    repo().archive(archived.id);

    expect(repo().list({ active: true }).total).toBe(1);
    expect(repo().list({ active: false }).total).toBe(1);
    expect(repo().list({ searchText: "Mus" }).items[0]!.id).toBe(active.id);
    expect(repo().list({ searchText: "Beispiel" }).items[0]!.id).toBe(archived.id);
  });

  it("sorts by last name with a stable id tie-break", () => {
    handle = createMigratedTestDatabase();
    repo().create({ firstName: "A", lastName: "Zimmer" });
    repo().create({ firstName: "B", lastName: "Anders" });

    const rows = repo().list({}, { field: "lastName", direction: "asc" });
    expect(rows.items.map((d) => d.lastName)).toEqual(["Anders", "Zimmer"]);
  });

  it("paginates stably", () => {
    handle = createMigratedTestDatabase();
    for (const lastName of ["Anders", "Bauer", "Cornelius"]) {
      repo().create({ firstName: "X", lastName });
    }

    const page = repo().list({}, { field: "lastName", direction: "asc" }, { limit: 2, offset: 1 });
    expect(page.items.map((d) => d.lastName)).toEqual(["Bauer", "Cornelius"]);
    expect(page.total).toBe(3);
  });

  it("filters by specialtyId", () => {
    handle = createMigratedTestDatabase();
    const specialtyRepo = new SpecialtyRepository(handle.db);
    const assignmentRepo = new DoctorSpecialtyRepository(handle.db);
    const specialty = specialtyRepo.create({ name: "Orthopädie" });
    const withSpecialty = repo().create({ firstName: "Max", lastName: "Muster" });
    repo().create({ firstName: "Erika", lastName: "Beispiel" });
    assignmentRepo.assign({ doctorId: withSpecialty.id, specialtyId: specialty.id });

    const filtered = repo().list({ specialtyId: specialty.id });
    expect(filtered.items.map((d) => d.id)).toEqual([withSpecialty.id]);
  });

  it("filters by facilityId and city via facility address", () => {
    handle = createMigratedTestDatabase();
    const facilityRepo = new FacilityRepository(handle.db);
    const assignmentRepo = new DoctorFacilityRepository(handle.db);
    const facility = facilityRepo.createWithAddress({
      facility: { name: "Praxis am Markt", facilityType: "arztpraxis" },
      address: {
        street: "Marktplatz",
        houseNumber: "1",
        postalCode: "10115",
        city: "Berlin",
        countryCode: "DE",
      },
    });
    const assigned = repo().create({ firstName: "Max", lastName: "Muster" });
    repo().create({ firstName: "Erika", lastName: "Beispiel" });
    assignmentRepo.assign({
      doctorId: assigned.id,
      facilityId: facility.id,
      validFrom: "2026-01-01",
    });

    expect(
      repo()
        .list({ facilityId: facility.id })
        .items.map((d) => d.id),
    ).toEqual([assigned.id]);
    expect(
      repo()
        .list({ city: "Berlin" })
        .items.map((d) => d.id),
    ).toEqual([assigned.id]);
  });

  it("returns specialties and facility assignments via getDetails", () => {
    handle = createMigratedTestDatabase();
    const specialtyRepo = new SpecialtyRepository(handle.db);
    const doctorSpecialtyRepo = new DoctorSpecialtyRepository(handle.db);
    const facilityRepo = new FacilityRepository(handle.db);
    const assignmentRepo = new DoctorFacilityRepository(handle.db);

    const doctor = repo().create({ firstName: "Max", lastName: "Muster" });
    const specialty = specialtyRepo.create({ name: "Orthopädie" });
    doctorSpecialtyRepo.assign({ doctorId: doctor.id, specialtyId: specialty.id, isPrimary: true });

    const facility = facilityRepo.createWithAddress({
      facility: { name: "Praxis am Markt", facilityType: "arztpraxis" },
    });
    assignmentRepo.assign({
      doctorId: doctor.id,
      facilityId: facility.id,
      validFrom: "2026-01-01",
    });

    const details = repo().getDetails(doctor.id);
    expect(details.specialties).toHaveLength(1);
    expect(details.specialties[0]!.specialty.id).toBe(specialty.id);
    expect(details.specialties[0]!.isPrimary).toBe(true);
    expect(details.facilityAssignments).toHaveLength(1);
    expect(details.facilityAssignments[0]!.facilityId).toBe(facility.id);
  });

  it("never includes full record contents in a thrown error's message", () => {
    handle = createMigratedTestDatabase();
    try {
      repo().create({ firstName: "   ", lastName: "Geheimnisvoller Nachname" });
      expect.unreachable("expected create to throw");
    } catch (error) {
      const message = (error as Error).message;
      expect(message).not.toContain("Geheimnisvoller Nachname");
    }
  });
});
