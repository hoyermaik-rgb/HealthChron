import { describe, it, expect } from "vitest";
import { deriveDisplayName } from "../../../src/modules/masterData/domain/doctor";

describe("deriveDisplayName", () => {
  it("combines first and last name when no title is set", () => {
    expect(deriveDisplayName(null, "Max", "Muster")).toBe("Max Muster");
  });

  it("prefixes the title when one is set", () => {
    expect(deriveDisplayName("Dr.", "Max", "Muster")).toBe("Dr. Max Muster");
  });
});
