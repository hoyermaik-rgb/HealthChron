import { describe, it, expect } from "vitest";
import { isAssignmentActive } from "../../../src/modules/masterData/domain/assignments";

describe("isAssignmentActive", () => {
  it("is active when the reference date is after validFrom and validUntil is null", () => {
    expect(isAssignmentActive({ validFrom: "2020-01-01", validUntil: null }, "2026-01-01")).toBe(
      true,
    );
  });

  it("is active exactly on validFrom", () => {
    expect(isAssignmentActive({ validFrom: "2026-01-01", validUntil: null }, "2026-01-01")).toBe(
      true,
    );
  });

  it("is not active before validFrom", () => {
    expect(isAssignmentActive({ validFrom: "2026-06-01", validUntil: null }, "2026-01-01")).toBe(
      false,
    );
  });

  it("is active exactly on validUntil", () => {
    expect(
      isAssignmentActive({ validFrom: "2020-01-01", validUntil: "2026-01-01" }, "2026-01-01"),
    ).toBe(true);
  });

  it("is not active the day after validUntil", () => {
    expect(
      isAssignmentActive({ validFrom: "2020-01-01", validUntil: "2026-01-01" }, "2026-01-02"),
    ).toBe(false);
  });

  it("is not active before a future validFrom even with validUntil null", () => {
    expect(isAssignmentActive({ validFrom: "2027-01-01", validUntil: null }, "2026-01-01")).toBe(
      false,
    );
  });
});
