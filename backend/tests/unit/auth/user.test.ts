import { describe, it, expect } from "vitest";
import {
  USERNAME_MAX_LENGTH,
  normalizeUsername,
  validateUsername,
} from "../../../src/modules/auth/domain/user";
import { ValidationError } from "../../../src/modules/auth/domain/errors";

describe("normalizeUsername", () => {
  it("trims leading and trailing whitespace", () => {
    expect(normalizeUsername("  maik  ")).toBe("maik");
  });

  it("collapses internal whitespace", () => {
    expect(normalizeUsername("maik   hoyer")).toBe("maik hoyer");
  });

  it("lowercases using German locale rules", () => {
    expect(normalizeUsername("MAIK")).toBe("maik");
    expect(normalizeUsername("MÜLLER")).toBe("müller");
  });
});

describe("validateUsername", () => {
  it("accepts a plausible username", () => {
    expect(() => validateUsername("maik")).not.toThrow();
  });

  it("rejects an empty username", () => {
    expect(() => validateUsername("")).toThrow(ValidationError);
  });

  it("rejects a whitespace-only username", () => {
    expect(() => validateUsername("   ")).toThrow(ValidationError);
  });

  it("rejects a username exceeding the maximum length", () => {
    expect(() => validateUsername("a".repeat(USERNAME_MAX_LENGTH + 1))).toThrow(ValidationError);
  });

  it("accepts a username at exactly the maximum length", () => {
    expect(() => validateUsername("a".repeat(USERNAME_MAX_LENGTH))).not.toThrow();
  });
});
