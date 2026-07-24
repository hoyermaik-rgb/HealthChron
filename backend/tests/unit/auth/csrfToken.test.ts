import { describe, it, expect } from "vitest";
import { generateCsrfToken, hashCsrfToken } from "../../../src/modules/auth/domain/csrfToken";

const HEX_SHA256_PATTERN = /^[0-9a-f]{64}$/;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

describe("generateCsrfToken", () => {
  it("returns a non-empty string", () => {
    expect(generateCsrfToken().length).toBeGreaterThan(0);
  });

  it("returns a sufficiently long token (32 random bytes, base64url)", () => {
    expect(generateCsrfToken().length).toBeGreaterThanOrEqual(40);
  });

  it("returns a base64url-safe string (no +, /, or = characters)", () => {
    expect(generateCsrfToken()).toMatch(BASE64URL_PATTERN);
  });

  it("returns a different token on every call", () => {
    expect(generateCsrfToken()).not.toBe(generateCsrfToken());
  });
});

describe("hashCsrfToken", () => {
  it("is deterministic: the same input produces the same output", () => {
    const token = generateCsrfToken();
    expect(hashCsrfToken(token)).toBe(hashCsrfToken(token));
  });

  it("produces different output for different input", () => {
    expect(hashCsrfToken("token-a")).not.toBe(hashCsrfToken("token-b"));
  });

  it("looks like a hex-encoded SHA-256 digest (64 hex characters)", () => {
    expect(hashCsrfToken(generateCsrfToken())).toMatch(HEX_SHA256_PATTERN);
  });
});
