import { describe, it, expect } from "vitest";
import { normalizeSpecialtyName } from "../../../src/modules/masterData/domain/specialty";

describe("normalizeSpecialtyName", () => {
  it("trims leading and trailing whitespace", () => {
    expect(normalizeSpecialtyName("  Orthopädie  ")).toBe("orthopädie");
  });

  it("collapses repeated internal whitespace to a single space", () => {
    expect(normalizeSpecialtyName("Allgemein   medizin")).toBe("allgemein medizin");
  });

  it("lowercases German umlauts correctly", () => {
    expect(normalizeSpecialtyName("Kardiologie")).toBe("kardiologie");
    expect(normalizeSpecialtyName("HNO-Heilkunde")).toBe("hno-heilkunde");
    expect(normalizeSpecialtyName("Übergangsmedizin")).toBe("übergangsmedizin");
  });

  it("produces the same normalized value for meaningful case/whitespace variants", () => {
    const a = normalizeSpecialtyName("Orthopädie");
    const b = normalizeSpecialtyName("  orthopädie ");
    const c = normalizeSpecialtyName("ORTHOPÄDIE");
    expect(a).toBe(b);
    expect(b).toBe(c);
  });
});
