import { describe, it, expect } from "vitest";
import { verifyCsrfToken } from "../../../src/modules/auth/domain/csrfVerification";
import { hashCsrfToken } from "../../../src/modules/auth/domain/csrfToken";

describe("verifyCsrfToken", () => {
  it("returns true when the provided token hashes to the stored hash", () => {
    const token = "some-csrf-token";
    expect(verifyCsrfToken(token, hashCsrfToken(token))).toBe(true);
  });

  it("returns false for a wrong token", () => {
    expect(verifyCsrfToken("wrong-token", hashCsrfToken("right-token"))).toBe(false);
  });

  it("returns false, not throw, when the stored hash has a different length than expected", () => {
    expect(() => verifyCsrfToken("some-token", "too-short")).not.toThrow();
    expect(verifyCsrfToken("some-token", "too-short")).toBe(false);
  });

  it("returns false, not throw, for an empty stored hash", () => {
    expect(() => verifyCsrfToken("some-token", "")).not.toThrow();
    expect(verifyCsrfToken("some-token", "")).toBe(false);
  });

  it("returns false for an empty provided token against a real stored hash", () => {
    expect(verifyCsrfToken("", hashCsrfToken("real-token"))).toBe(false);
  });
});
