import { describe, it, expect, afterEach } from "vitest";
import { createMigratedTestDatabase } from "../helpers/testDatabase";
import { DoctorRepository } from "../../../src/modules/masterData/repositories/doctorRepository";
import { SpecialtyRepository } from "../../../src/modules/masterData/repositories/specialtyRepository";
import { DoctorSpecialtyRepository } from "../../../src/modules/masterData/repositories/doctorSpecialtyRepository";
import {
  ConflictError,
  InvalidStateError,
  NotFoundError,
} from "../../../src/modules/masterData/domain/errors";

describe("DoctorSpecialtyRepository", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  function setup() {
    const doctors = new DoctorRepository(handle!.db);
    const specialties = new SpecialtyRepository(handle!.db);
    const assignments = new DoctorSpecialtyRepository(handle!.db);
    return { doctors, specialties, assignments };
  }

  it("assigns a specialty to a doctor", () => {
    handle = createMigratedTestDatabase();
    const { doctors, specialties, assignments } = setup();
    const doctor = doctors.create({ firstName: "Max", lastName: "Muster" });
    const specialty = specialties.create({ name: "Orthopädie" });

    const assignment = assignments.assign({ doctorId: doctor.id, specialtyId: specialty.id });

    expect(assignment.doctorId).toBe(doctor.id);
    expect(assignment.specialtyId).toBe(specialty.id);
    expect(assignment.isPrimary).toBe(false);
  });

  it("throws NotFoundError for an unknown doctor or specialty", () => {
    handle = createMigratedTestDatabase();
    const { specialties, doctors, assignments } = setup();
    const specialty = specialties.create({ name: "Orthopädie" });
    const doctor = doctors.create({ firstName: "Max", lastName: "Muster" });

    expect(() => assignments.assign({ doctorId: "unknown", specialtyId: specialty.id })).toThrow(
      NotFoundError,
    );
    expect(() => assignments.assign({ doctorId: doctor.id, specialtyId: "unknown" })).toThrow(
      NotFoundError,
    );
  });

  it("rejects assigning a deactivated specialty", () => {
    handle = createMigratedTestDatabase();
    const { doctors, specialties, assignments } = setup();
    const doctor = doctors.create({ firstName: "Max", lastName: "Muster" });
    const specialty = specialties.create({ name: "Orthopädie" });
    specialties.setActive(specialty.id, false);

    expect(() => assignments.assign({ doctorId: doctor.id, specialtyId: specialty.id })).toThrow(
      InvalidStateError,
    );
  });

  it("rejects a duplicate doctor/specialty assignment", () => {
    handle = createMigratedTestDatabase();
    const { doctors, specialties, assignments } = setup();
    const doctor = doctors.create({ firstName: "Max", lastName: "Muster" });
    const specialty = specialties.create({ name: "Orthopädie" });
    assignments.assign({ doctorId: doctor.id, specialtyId: specialty.id });

    expect(() => assignments.assign({ doctorId: doctor.id, specialtyId: specialty.id })).toThrow(
      ConflictError,
    );
  });

  it("supports a doctor with multiple specialties", () => {
    handle = createMigratedTestDatabase();
    const { doctors, specialties, assignments } = setup();
    const doctor = doctors.create({ firstName: "Max", lastName: "Muster" });
    const specialtyA = specialties.create({ name: "Orthopädie" });
    const specialtyB = specialties.create({ name: "Radiologie" });

    assignments.assign({ doctorId: doctor.id, specialtyId: specialtyA.id, isPrimary: true });
    assignments.assign({ doctorId: doctor.id, specialtyId: specialtyB.id });

    expect(assignments.listForDoctor(doctor.id)).toHaveLength(2);
  });

  it("demotes the previous primary when a new primary is assigned at creation time", () => {
    handle = createMigratedTestDatabase();
    const { doctors, specialties, assignments } = setup();
    const doctor = doctors.create({ firstName: "Max", lastName: "Muster" });
    const specialtyA = specialties.create({ name: "Orthopädie" });
    const specialtyB = specialties.create({ name: "Radiologie" });

    const first = assignments.assign({
      doctorId: doctor.id,
      specialtyId: specialtyA.id,
      isPrimary: true,
    });
    assignments.assign({ doctorId: doctor.id, specialtyId: specialtyB.id, isPrimary: true });

    const list = assignments.listForDoctor(doctor.id);
    expect(list.find((a) => a.id === first.id)!.isPrimary).toBe(false);
    expect(list.filter((a) => a.isPrimary)).toHaveLength(1);
  });

  it("switches the primary specialty via setPrimary", () => {
    handle = createMigratedTestDatabase();
    const { doctors, specialties, assignments } = setup();
    const doctor = doctors.create({ firstName: "Max", lastName: "Muster" });
    const specialtyA = specialties.create({ name: "Orthopädie" });
    const specialtyB = specialties.create({ name: "Radiologie" });

    const first = assignments.assign({
      doctorId: doctor.id,
      specialtyId: specialtyA.id,
      isPrimary: true,
    });
    const second = assignments.assign({ doctorId: doctor.id, specialtyId: specialtyB.id });

    const updated = assignments.setPrimary(second.id);

    expect(updated.isPrimary).toBe(true);
    expect(assignments.listForDoctor(doctor.id).find((a) => a.id === first.id)!.isPrimary).toBe(
      false,
    );
  });

  it("enforces at most one primary specialty per doctor even under repeated setPrimary calls", () => {
    handle = createMigratedTestDatabase();
    const { doctors, specialties, assignments } = setup();
    const doctor = doctors.create({ firstName: "Max", lastName: "Muster" });
    const specialtyA = specialties.create({ name: "Orthopädie" });
    const specialtyB = specialties.create({ name: "Radiologie" });
    const specialtyC = specialties.create({ name: "Kardiologie" });

    const a = assignments.assign({
      doctorId: doctor.id,
      specialtyId: specialtyA.id,
      isPrimary: true,
    });
    const b = assignments.assign({ doctorId: doctor.id, specialtyId: specialtyB.id });
    const c = assignments.assign({ doctorId: doctor.id, specialtyId: specialtyC.id });

    assignments.setPrimary(b.id);
    assignments.setPrimary(c.id);
    assignments.setPrimary(a.id);

    const primaries = assignments.listForDoctor(doctor.id).filter((row) => row.isPrimary);
    expect(primaries).toHaveLength(1);
    expect(primaries[0]!.id).toBe(a.id);
  });

  it("removes an assignment (hard delete, no history)", () => {
    handle = createMigratedTestDatabase();
    const { doctors, specialties, assignments } = setup();
    const doctor = doctors.create({ firstName: "Max", lastName: "Muster" });
    const specialty = specialties.create({ name: "Orthopädie" });
    const assignment = assignments.assign({ doctorId: doctor.id, specialtyId: specialty.id });

    assignments.remove(assignment.id);

    expect(assignments.listForDoctor(doctor.id)).toHaveLength(0);
  });

  it("throws NotFoundError when removing or setting primary on an unknown assignment", () => {
    handle = createMigratedTestDatabase();
    const { assignments } = setup();
    expect(() => assignments.remove("unknown-id")).toThrow(NotFoundError);
    expect(() => assignments.setPrimary("unknown-id")).toThrow(NotFoundError);
  });
});
