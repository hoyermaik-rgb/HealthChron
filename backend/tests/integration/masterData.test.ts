import { describe, it, expect, afterEach } from "vitest";
import { eq } from "drizzle-orm";
import { createMigratedTestDatabase } from "./helpers/testDatabase";
import { runMigrations } from "../../src/database/migrate";
import { generateId } from "../../src/services/id";
import { nowIso } from "../../src/services/time";
import {
  addresses,
  specialties,
  doctors,
  medicalFacilities,
  doctorSpecialties,
  doctorFacilityAssignments,
} from "../../src/database/schema";

const UUIDV7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const MASTER_DATA_TABLES = [
  "addresses",
  "specialties",
  "doctors",
  "medical_facilities",
  "doctor_specialties",
  "doctor_facility_assignments",
];

describe("HC-02.2 master data schema", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  function tableNames(): string[] {
    return (
      handle!.sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
        .all() as Array<{ name: string }>
    ).map((row) => row.name);
  }

  function columnNames(table: string): string[] {
    return (
      handle!.sqlite.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>
    ).map((row) => row.name);
  }

  function insertDoctor(overrides: Partial<typeof doctors.$inferInsert> = {}) {
    const id = overrides.id ?? generateId();
    const timestamp = nowIso();
    handle!.db
      .insert(doctors)
      .values({
        id,
        firstName: "Max",
        lastName: "Muster",
        active: true,
        createdAt: timestamp,
        updatedAt: timestamp,
        ...overrides,
      })
      .run();
    return id;
  }

  function insertSpecialty(overrides: Partial<typeof specialties.$inferInsert> = {}) {
    const id = overrides.id ?? generateId();
    const timestamp = nowIso();
    handle!.db
      .insert(specialties)
      .values({
        id,
        name: "Orthopädie",
        normalizedName: "orthopaedie",
        active: true,
        createdAt: timestamp,
        updatedAt: timestamp,
        ...overrides,
      })
      .run();
    return id;
  }

  function insertFacility(overrides: Partial<typeof medicalFacilities.$inferInsert> = {}) {
    const id = overrides.id ?? generateId();
    const timestamp = nowIso();
    handle!.db
      .insert(medicalFacilities)
      .values({
        id,
        name: "Praxis am Markt",
        facilityType: "arztpraxis",
        active: true,
        createdAt: timestamp,
        updatedAt: timestamp,
        ...overrides,
      })
      .run();
    return id;
  }

  // --- Migration ---

  it("creates all master data tables via the migration", () => {
    handle = createMigratedTestDatabase();
    const names = tableNames();
    for (const table of MASTER_DATA_TABLES) {
      expect(names).toContain(table);
    }
  });

  it("applies the migration a second time without error or schema change (idempotent)", () => {
    handle = createMigratedTestDatabase();
    const before = tableNames();

    expect(() => runMigrations(handle!.db)).not.toThrow();

    expect(tableNames()).toEqual(before);
  });

  it("has the foreign_keys pragma enabled", () => {
    handle = createMigratedTestDatabase();
    expect(Boolean(handle.sqlite.pragma("foreign_keys", { simple: true }))).toBe(true);
  });

  // --- Schema shape ---

  it("doctors table has no specialty_id column (many-to-many via doctor_specialties instead)", () => {
    handle = createMigratedTestDatabase();
    expect(columnNames("doctors")).not.toContain("specialty_id");
  });

  // --- UUID ---

  it("the shared id service produces UUIDv7-shaped identifiers", () => {
    expect(generateId()).toMatch(UUIDV7_PATTERN);
  });

  it("the shared id service produces unique identifiers", () => {
    const ids = new Set(Array.from({ length: 100 }, () => generateId()));
    expect(ids.size).toBe(100);
  });

  it("rejects a second row with a duplicate primary key", () => {
    handle = createMigratedTestDatabase();
    const id = insertDoctor();
    expect(() => insertDoctor({ id })).toThrow();
  });

  it("stores a doctor with a UUIDv7 primary key", () => {
    handle = createMigratedTestDatabase();
    const id = insertDoctor();

    const rows = handle.db.select().from(doctors).where(eq(doctors.id, id)).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.id).toMatch(UUIDV7_PATTERN);
  });

  // --- CHECK constraints: doctors ---

  it("rejects a doctor with an empty first name", () => {
    handle = createMigratedTestDatabase();
    expect(() => insertDoctor({ firstName: "   " })).toThrow();
  });

  it("rejects a doctor with an implausible email", () => {
    handle = createMigratedTestDatabase();
    expect(() => insertDoctor({ email: "not-an-email" })).toThrow();
  });

  it("accepts a doctor with a plausible email", () => {
    handle = createMigratedTestDatabase();
    expect(() => insertDoctor({ email: "max.muster@example.com" })).not.toThrow();
  });

  it("rejects a doctor with an implausible ui_color", () => {
    handle = createMigratedTestDatabase();
    expect(() => insertDoctor({ uiColor: "blue" })).toThrow();
  });

  it("accepts a doctor with a valid hex ui_color", () => {
    handle = createMigratedTestDatabase();
    expect(() => insertDoctor({ uiColor: "#1a2b3c" })).not.toThrow();
  });

  it("rejects a doctor marked archived while still active", () => {
    handle = createMigratedTestDatabase();
    expect(() => insertDoctor({ active: true, archivedAt: nowIso() })).toThrow();
  });

  it("accepts an archived, inactive doctor", () => {
    handle = createMigratedTestDatabase();
    expect(() => insertDoctor({ active: false, archivedAt: nowIso() })).not.toThrow();
  });

  // --- CHECK constraints and FK: medical_facilities ---

  it("rejects a facility_type outside the controlled value list", () => {
    handle = createMigratedTestDatabase();
    expect(() => insertFacility({ facilityType: "not_a_real_type" as never })).toThrow();
  });

  it("accepts every facility_type from the controlled value list", () => {
    handle = createMigratedTestDatabase();
    const types = [
      "arztpraxis",
      "gemeinschaftspraxis",
      "medizinisches_versorgungszentrum",
      "krankenhaus",
      "klinik",
      "labor",
      "radiologie",
      "physiotherapie",
      "apotheke",
      "reha_einrichtung",
      "sonstige",
    ] as const;
    for (const facilityType of types) {
      expect(() => insertFacility({ facilityType })).not.toThrow();
    }
  });

  it("links a facility to an address via a real foreign key", () => {
    handle = createMigratedTestDatabase();
    const timestamp = nowIso();
    const addressId = generateId();
    handle.db
      .insert(addresses)
      .values({
        id: addressId,
        street: "Beispielweg",
        houseNumber: "12b",
        postalCode: "10115",
        city: "Berlin",
        countryCode: "DE",
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();

    const facilityId = insertFacility({ addressId });
    const rows = handle.db
      .select()
      .from(medicalFacilities)
      .where(eq(medicalFacilities.id, facilityId))
      .all();
    expect(rows[0]!.addressId).toBe(addressId);
  });

  it("stores a house number containing letters", () => {
    handle = createMigratedTestDatabase();
    const timestamp = nowIso();
    const addressId = generateId();
    handle.db
      .insert(addresses)
      .values({
        id: addressId,
        street: "Beispielweg",
        houseNumber: "12b",
        postalCode: "10115",
        city: "Berlin",
        countryCode: "DE",
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();

    const rows = handle.db.select().from(addresses).where(eq(addresses.id, addressId)).all();
    expect(rows[0]!.houseNumber).toBe("12b");
  });

  it("stores a postal code with a leading zero without truncating it", () => {
    handle = createMigratedTestDatabase();
    const timestamp = nowIso();
    const addressId = generateId();
    handle.db
      .insert(addresses)
      .values({
        id: addressId,
        street: "Beispielweg",
        houseNumber: "1",
        postalCode: "01067",
        city: "Dresden",
        countryCode: "DE",
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();

    const rows = handle.db.select().from(addresses).where(eq(addresses.id, addressId)).all();
    expect(rows[0]!.postalCode).toBe("01067");
  });

  it("prevents deleting an address that is still referenced by a facility", () => {
    handle = createMigratedTestDatabase();
    const timestamp = nowIso();
    const addressId = generateId();
    handle.db
      .insert(addresses)
      .values({
        id: addressId,
        street: "Beispielweg",
        houseNumber: "12b",
        postalCode: "10115",
        city: "Berlin",
        countryCode: "DE",
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();
    insertFacility({ addressId });

    expect(() => handle!.db.delete(addresses).where(eq(addresses.id, addressId)).run()).toThrow();
  });

  // --- UNIQUE: specialties ---

  it("rejects a second specialty with a duplicate normalized_name", () => {
    handle = createMigratedTestDatabase();
    insertSpecialty({ normalizedName: "orthopaedie" });
    expect(() =>
      insertSpecialty({ id: generateId(), name: "Orthopädie (2)", normalizedName: "orthopaedie" }),
    ).toThrow();
  });

  // --- doctor_specialties: FK, UNIQUE, many-to-many, primary ---

  it("rejects a doctor_specialties row referencing an unknown doctor", () => {
    handle = createMigratedTestDatabase();
    const specialtyId = insertSpecialty();
    expect(() =>
      handle!.db
        .insert(doctorSpecialties)
        .values({
          id: generateId(),
          doctorId: "unknown-doctor",
          specialtyId,
          isPrimary: true,
          createdAt: nowIso(),
        })
        .run(),
    ).toThrow();
  });

  it("supports many-to-many: one doctor with multiple specialties", () => {
    handle = createMigratedTestDatabase();
    const doctorId = insertDoctor();
    const specialtyA = insertSpecialty({ name: "Orthopädie", normalizedName: "orthopaedie" });
    const specialtyB = insertSpecialty({
      id: generateId(),
      name: "Radiologie",
      normalizedName: "radiologie",
    });

    handle.db
      .insert(doctorSpecialties)
      .values([
        {
          id: generateId(),
          doctorId,
          specialtyId: specialtyA,
          isPrimary: true,
          createdAt: nowIso(),
        },
        {
          id: generateId(),
          doctorId,
          specialtyId: specialtyB,
          isPrimary: false,
          createdAt: nowIso(),
        },
      ])
      .run();

    const rows = handle.db
      .select()
      .from(doctorSpecialties)
      .where(eq(doctorSpecialties.doctorId, doctorId))
      .all();
    expect(rows).toHaveLength(2);
  });

  it("supports many-to-many: one specialty shared by multiple doctors", () => {
    handle = createMigratedTestDatabase();
    const specialtyId = insertSpecialty();
    const doctorA = insertDoctor();
    const doctorB = insertDoctor({ id: generateId() });

    handle.db
      .insert(doctorSpecialties)
      .values([
        { id: generateId(), doctorId: doctorA, specialtyId, isPrimary: true, createdAt: nowIso() },
        { id: generateId(), doctorId: doctorB, specialtyId, isPrimary: true, createdAt: nowIso() },
      ])
      .run();

    const rows = handle.db
      .select()
      .from(doctorSpecialties)
      .where(eq(doctorSpecialties.specialtyId, specialtyId))
      .all();
    expect(rows).toHaveLength(2);
  });

  it("rejects a duplicate doctor/specialty combination", () => {
    handle = createMigratedTestDatabase();
    const doctorId = insertDoctor();
    const specialtyId = insertSpecialty();
    handle.db
      .insert(doctorSpecialties)
      .values({ id: generateId(), doctorId, specialtyId, isPrimary: true, createdAt: nowIso() })
      .run();

    expect(() =>
      handle!.db
        .insert(doctorSpecialties)
        .values({ id: generateId(), doctorId, specialtyId, isPrimary: false, createdAt: nowIso() })
        .run(),
    ).toThrow();
  });

  it("rejects a second primary specialty for the same doctor", () => {
    handle = createMigratedTestDatabase();
    const doctorId = insertDoctor();
    const specialtyA = insertSpecialty({ name: "Orthopädie", normalizedName: "orthopaedie" });
    const specialtyB = insertSpecialty({
      id: generateId(),
      name: "Radiologie",
      normalizedName: "radiologie",
    });
    handle.db
      .insert(doctorSpecialties)
      .values({
        id: generateId(),
        doctorId,
        specialtyId: specialtyA,
        isPrimary: true,
        createdAt: nowIso(),
      })
      .run();

    expect(() =>
      handle!.db
        .insert(doctorSpecialties)
        .values({
          id: generateId(),
          doctorId,
          specialtyId: specialtyB,
          isPrimary: true,
          createdAt: nowIso(),
        })
        .run(),
    ).toThrow();
  });

  // --- doctor_facility_assignments: historisation, multiple assignments, primary, dates ---

  it("supports historisation: the same doctor/facility pair can recur across non-overlapping periods", () => {
    handle = createMigratedTestDatabase();
    const doctorId = insertDoctor();
    const facilityId = insertFacility();
    const timestamp = nowIso();

    handle.db
      .insert(doctorFacilityAssignments)
      .values([
        {
          id: generateId(),
          doctorId,
          facilityId,
          isPrimary: false,
          validFrom: "2020-01-01",
          validUntil: "2022-12-31",
          createdAt: timestamp,
          updatedAt: timestamp,
        },
        {
          id: generateId(),
          doctorId,
          facilityId,
          isPrimary: true,
          validFrom: "2026-01-01",
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      ])
      .run();

    const rows = handle.db
      .select()
      .from(doctorFacilityAssignments)
      .where(eq(doctorFacilityAssignments.doctorId, doctorId))
      .all();
    expect(rows).toHaveLength(2);
  });

  it("supports multiple simultaneously active assignments for one doctor", () => {
    handle = createMigratedTestDatabase();
    const doctorId = insertDoctor();
    const facilityA = insertFacility();
    const facilityB = insertFacility({ id: generateId(), name: "Klinik am Park" });
    const timestamp = nowIso();

    handle.db
      .insert(doctorFacilityAssignments)
      .values([
        {
          id: generateId(),
          doctorId,
          facilityId: facilityA,
          isPrimary: true,
          validFrom: "2026-01-01",
          createdAt: timestamp,
          updatedAt: timestamp,
        },
        {
          id: generateId(),
          doctorId,
          facilityId: facilityB,
          isPrimary: false,
          validFrom: "2026-02-01",
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      ])
      .run();

    const rows = handle.db
      .select()
      .from(doctorFacilityAssignments)
      .where(eq(doctorFacilityAssignments.doctorId, doctorId))
      .all();
    expect(rows.filter((row) => row.validUntil === null)).toHaveLength(2);
  });

  it("rejects a second simultaneously active primary assignment for the same doctor", () => {
    handle = createMigratedTestDatabase();
    const doctorId = insertDoctor();
    const facilityA = insertFacility();
    const facilityB = insertFacility({ id: generateId(), name: "Klinik am Park" });
    const timestamp = nowIso();

    handle.db
      .insert(doctorFacilityAssignments)
      .values({
        id: generateId(),
        doctorId,
        facilityId: facilityA,
        isPrimary: true,
        validFrom: "2026-01-01",
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();

    expect(() =>
      handle!.db
        .insert(doctorFacilityAssignments)
        .values({
          id: generateId(),
          doctorId,
          facilityId: facilityB,
          isPrimary: true,
          validFrom: "2026-02-01",
          createdAt: timestamp,
          updatedAt: timestamp,
        })
        .run(),
    ).toThrow();
  });

  it("allows a primary assignment to end and a different facility to become primary afterwards", () => {
    handle = createMigratedTestDatabase();
    const doctorId = insertDoctor();
    const facilityA = insertFacility();
    const facilityB = insertFacility({ id: generateId(), name: "Klinik am Park" });
    const timestamp = nowIso();

    handle.db
      .insert(doctorFacilityAssignments)
      .values({
        id: generateId(),
        doctorId,
        facilityId: facilityA,
        isPrimary: true,
        validFrom: "2020-01-01",
        validUntil: "2025-12-31",
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();

    expect(() =>
      handle!.db
        .insert(doctorFacilityAssignments)
        .values({
          id: generateId(),
          doctorId,
          facilityId: facilityB,
          isPrimary: true,
          validFrom: "2026-01-01",
          createdAt: timestamp,
          updatedAt: timestamp,
        })
        .run(),
    ).not.toThrow();
  });

  it("rejects an assignment where valid_until is before valid_from", () => {
    handle = createMigratedTestDatabase();
    const doctorId = insertDoctor();
    const facilityId = insertFacility();
    const timestamp = nowIso();

    expect(() =>
      handle!.db
        .insert(doctorFacilityAssignments)
        .values({
          id: generateId(),
          doctorId,
          facilityId,
          isPrimary: false,
          validFrom: "2026-05-01",
          validUntil: "2026-01-01",
          createdAt: timestamp,
          updatedAt: timestamp,
        })
        .run(),
    ).toThrow();
  });

  it("archives an assignment by setting valid_until instead of deleting the row", () => {
    handle = createMigratedTestDatabase();
    const doctorId = insertDoctor();
    const facilityId = insertFacility();
    const timestamp = nowIso();
    const assignmentId = generateId();

    handle.db
      .insert(doctorFacilityAssignments)
      .values({
        id: assignmentId,
        doctorId,
        facilityId,
        isPrimary: true,
        validFrom: "2026-01-01",
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();

    handle.db
      .update(doctorFacilityAssignments)
      .set({ validUntil: "2026-06-30", updatedAt: nowIso() })
      .where(eq(doctorFacilityAssignments.id, assignmentId))
      .run();

    const rows = handle.db
      .select()
      .from(doctorFacilityAssignments)
      .where(eq(doctorFacilityAssignments.id, assignmentId))
      .all();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.validUntil).toBe("2026-06-30");
  });

  it("rejects a doctor_facility_assignments row referencing an unknown facility", () => {
    handle = createMigratedTestDatabase();
    const doctorId = insertDoctor();

    expect(() =>
      handle!.db
        .insert(doctorFacilityAssignments)
        .values({
          id: generateId(),
          doctorId,
          facilityId: "unknown-facility",
          isPrimary: false,
          validFrom: "2026-01-01",
          createdAt: nowIso(),
          updatedAt: nowIso(),
        })
        .run(),
    ).toThrow();
  });

  // --- Archivierung / referenzielle Sicherheit ---

  it("prevents deleting a doctor that still has dependent rows", () => {
    handle = createMigratedTestDatabase();
    const doctorId = insertDoctor();
    const specialtyId = insertSpecialty();
    handle.db
      .insert(doctorSpecialties)
      .values({ id: generateId(), doctorId, specialtyId, isPrimary: true, createdAt: nowIso() })
      .run();

    expect(() => handle!.db.delete(doctors).where(eq(doctors.id, doctorId)).run()).toThrow();
  });

  it("archives a doctor via archived_at and active=false instead of deleting the row", () => {
    handle = createMigratedTestDatabase();
    const doctorId = insertDoctor();

    handle.db
      .update(doctors)
      .set({ active: false, archivedAt: nowIso(), updatedAt: nowIso() })
      .where(eq(doctors.id, doctorId))
      .run();

    const rows = handle.db.select().from(doctors).where(eq(doctors.id, doctorId)).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.active).toBe(false);
    expect(rows[0]!.archivedAt).not.toBeNull();
  });
});
