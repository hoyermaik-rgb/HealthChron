import { describe, it, expect, afterEach } from "vitest";
import { createMigratedTestDatabase } from "../helpers/testDatabase";
import { DoctorRepository } from "../../../src/modules/masterData/repositories/doctorRepository";
import { FacilityRepository } from "../../../src/modules/masterData/repositories/facilityRepository";
import { DoctorFacilityRepository } from "../../../src/modules/masterData/repositories/doctorFacilityRepository";
import {
  ConflictError,
  InvalidStateError,
  NotFoundError,
  ValidationError,
} from "../../../src/modules/masterData/domain/errors";

describe("DoctorFacilityRepository", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  function setup() {
    const doctors = new DoctorRepository(handle!.db);
    const facilities = new FacilityRepository(handle!.db);
    const assignments = new DoctorFacilityRepository(handle!.db);
    return { doctors, facilities, assignments };
  }

  function createDoctor(doctors: DoctorRepository, lastName = "Muster") {
    return doctors.create({ firstName: "Max", lastName });
  }

  function createFacility(facilities: FacilityRepository, name = "Praxis am Markt") {
    return facilities.createWithAddress({ facility: { name, facilityType: "arztpraxis" } });
  }

  it("creates an open-ended assignment", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctor = createDoctor(doctors);
    const facility = createFacility(facilities);

    const assignment = assignments.assign({
      doctorId: doctor.id,
      facilityId: facility.id,
      validFrom: "2026-01-01",
    });

    expect(assignment.validUntil).toBeNull();
    expect(assignment.isPrimary).toBe(false);
  });

  it("throws NotFoundError for an unknown doctor or facility", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctor = createDoctor(doctors);
    const facility = createFacility(facilities);

    expect(() =>
      assignments.assign({ doctorId: "unknown", facilityId: facility.id, validFrom: "2026-01-01" }),
    ).toThrow(NotFoundError);
    expect(() =>
      assignments.assign({ doctorId: doctor.id, facilityId: "unknown", validFrom: "2026-01-01" }),
    ).toThrow(NotFoundError);
  });

  it("rejects a new assignment for an archived doctor or facility", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctor = createDoctor(doctors);
    const facility = createFacility(facilities);
    doctors.archive(doctor.id);

    expect(() =>
      assignments.assign({ doctorId: doctor.id, facilityId: facility.id, validFrom: "2026-01-01" }),
    ).toThrow(InvalidStateError);

    const activeDoctor = createDoctor(doctors, "Anders");
    facilities.archive(facility.id);
    expect(() =>
      assignments.assign({
        doctorId: activeDoctor.id,
        facilityId: facility.id,
        validFrom: "2026-01-01",
      }),
    ).toThrow(InvalidStateError);
  });

  it("rejects an invalid date range", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctor = createDoctor(doctors);
    const facility = createFacility(facilities);

    expect(() =>
      assignments.assign({
        doctorId: doctor.id,
        facilityId: facility.id,
        validFrom: "2026-05-01",
        validUntil: "2026-01-01",
      }),
    ).toThrow(ValidationError);
  });

  it("rejects a duplicate identical assignment (same doctor/facility/validFrom)", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctor = createDoctor(doctors);
    const facility = createFacility(facilities);
    assignments.assign({ doctorId: doctor.id, facilityId: facility.id, validFrom: "2026-01-01" });

    expect(() =>
      assignments.assign({ doctorId: doctor.id, facilityId: facility.id, validFrom: "2026-01-01" }),
    ).toThrow(ConflictError);
  });

  it("allows the same doctor/facility pair to recur across non-overlapping periods", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctor = createDoctor(doctors);
    const facility = createFacility(facilities);

    assignments.assign({
      doctorId: doctor.id,
      facilityId: facility.id,
      validFrom: "2020-01-01",
      validUntil: "2022-12-31",
    });
    assignments.assign({ doctorId: doctor.id, facilityId: facility.id, validFrom: "2026-01-01" });

    expect(assignments.listForDoctor(doctor.id)).toHaveLength(2);
  });

  it("supports multiple simultaneously active assignments for one doctor", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctor = createDoctor(doctors);
    const facilityA = createFacility(facilities, "Praxis A");
    const facilityB = createFacility(facilities, "Praxis B");

    assignments.assign({ doctorId: doctor.id, facilityId: facilityA.id, validFrom: "2026-01-01" });
    assignments.assign({ doctorId: doctor.id, facilityId: facilityB.id, validFrom: "2026-01-01" });

    const list = assignments.listForDoctor(doctor.id);
    expect(list.filter((a) => a.validUntil === null)).toHaveLength(2);
  });

  it("ends an assignment by setting validUntil instead of deleting it", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctor = createDoctor(doctors);
    const facility = createFacility(facilities);
    const assignment = assignments.assign({
      doctorId: doctor.id,
      facilityId: facility.id,
      validFrom: "2026-01-01",
    });

    const ended = assignments.endAssignment(assignment.id, "2026-06-30");

    expect(ended.validUntil).toBe("2026-06-30");
    expect(assignments.listForDoctor(doctor.id)).toHaveLength(1);
  });

  it("rejects ending an assignment with a validUntil before validFrom", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctor = createDoctor(doctors);
    const facility = createFacility(facilities);
    const assignment = assignments.assign({
      doctorId: doctor.id,
      facilityId: facility.id,
      validFrom: "2026-05-01",
    });

    expect(() => assignments.endAssignment(assignment.id, "2026-01-01")).toThrow(ValidationError);
  });

  it("rejects ending an assignment that has already ended", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctor = createDoctor(doctors);
    const facility = createFacility(facilities);
    const assignment = assignments.assign({
      doctorId: doctor.id,
      facilityId: facility.id,
      validFrom: "2026-01-01",
    });
    assignments.endAssignment(assignment.id, "2026-06-30");

    expect(() => assignments.endAssignment(assignment.id, "2026-12-31")).toThrow(InvalidStateError);
  });

  it("keeps a historical (ended) assignment readable", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctor = createDoctor(doctors);
    const facility = createFacility(facilities);
    const assignment = assignments.assign({
      doctorId: doctor.id,
      facilityId: facility.id,
      validFrom: "2026-01-01",
    });
    assignments.endAssignment(assignment.id, "2026-06-30");

    expect(assignments.getById(assignment.id).validUntil).toBe("2026-06-30");
  });

  it("sets a primary active assignment and demotes the previous one at creation time", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctor = createDoctor(doctors);
    const facilityA = createFacility(facilities, "Praxis A");
    const facilityB = createFacility(facilities, "Praxis B");

    const first = assignments.assign({
      doctorId: doctor.id,
      facilityId: facilityA.id,
      validFrom: "2026-01-01",
      isPrimary: true,
    });
    assignments.assign({
      doctorId: doctor.id,
      facilityId: facilityB.id,
      validFrom: "2026-02-01",
      isPrimary: true,
    });

    const list = assignments.listForDoctor(doctor.id);
    expect(list.find((a) => a.id === first.id)!.isPrimary).toBe(false);
    expect(list.filter((a) => a.isPrimary)).toHaveLength(1);
  });

  it("switches the primary facility via setPrimary", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctor = createDoctor(doctors);
    const facilityA = createFacility(facilities, "Praxis A");
    const facilityB = createFacility(facilities, "Praxis B");

    const first = assignments.assign({
      doctorId: doctor.id,
      facilityId: facilityA.id,
      validFrom: "2026-01-01",
      isPrimary: true,
    });
    const second = assignments.assign({
      doctorId: doctor.id,
      facilityId: facilityB.id,
      validFrom: "2026-02-01",
    });

    const updated = assignments.setPrimary(second.id);

    expect(updated.isPrimary).toBe(true);
    expect(assignments.getById(first.id).isPrimary).toBe(false);
  });

  it("allows a new primary after the previous primary assignment has ended", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctor = createDoctor(doctors);
    const facilityA = createFacility(facilities, "Praxis A");
    const facilityB = createFacility(facilities, "Praxis B");

    const first = assignments.assign({
      doctorId: doctor.id,
      facilityId: facilityA.id,
      validFrom: "2020-01-01",
      isPrimary: true,
    });
    assignments.endAssignment(first.id, "2025-12-31");

    expect(() =>
      assignments.assign({
        doctorId: doctor.id,
        facilityId: facilityB.id,
        validFrom: "2026-01-01",
        isPrimary: true,
      }),
    ).not.toThrow();
  });

  it("rejects setting a closed (ended) assignment as primary", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctor = createDoctor(doctors);
    const facility = createFacility(facilities);
    const assignment = assignments.assign({
      doctorId: doctor.id,
      facilityId: facility.id,
      validFrom: "2020-01-01",
    });
    assignments.endAssignment(assignment.id, "2025-12-31");

    expect(() => assignments.setPrimary(assignment.id)).toThrow(InvalidStateError);
  });

  it("lists assignments for a facility", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctorA = createDoctor(doctors, "Anders");
    const doctorB = createDoctor(doctors, "Bauer");
    const facility = createFacility(facilities);

    assignments.assign({ doctorId: doctorA.id, facilityId: facility.id, validFrom: "2026-01-01" });
    assignments.assign({ doctorId: doctorB.id, facilityId: facility.id, validFrom: "2026-01-01" });

    expect(assignments.listForFacility(facility.id)).toHaveLength(2);
  });

  it("updates contact fields without touching validFrom/validUntil", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctor = createDoctor(doctors);
    const facility = createFacility(facilities);
    const assignment = assignments.assign({
      doctorId: doctor.id,
      facilityId: facility.id,
      validFrom: "2026-01-01",
    });

    const updated = assignments.update(assignment.id, { phone: "030-123456" });

    expect(updated.phone).toBe("030-123456");
    expect(updated.validFrom).toBe("2026-01-01");
    expect(updated.validUntil).toBeNull();
  });

  it("rejects an update that would make validUntil precede the existing validFrom", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctor = createDoctor(doctors);
    const facility = createFacility(facilities);
    const assignment = assignments.assign({
      doctorId: doctor.id,
      facilityId: facility.id,
      validFrom: "2026-05-01",
    });

    expect(() => assignments.update(assignment.id, { validUntil: "2026-01-01" })).toThrow(
      ValidationError,
    );
  });

  it("rejects an implausible email on assignment contact data", () => {
    handle = createMigratedTestDatabase();
    const { doctors, facilities, assignments } = setup();
    const doctor = createDoctor(doctors);
    const facility = createFacility(facilities);

    expect(() =>
      assignments.assign({
        doctorId: doctor.id,
        facilityId: facility.id,
        validFrom: "2026-01-01",
        email: "not-an-email",
      }),
    ).toThrow(ValidationError);
  });
});
