import { describe, it, expect } from "vitest";
import {
  generateSessionToken,
  hashSessionToken,
} from "../../../src/modules/auth/domain/sessionToken";

const HEX_SHA256_PATTERN = /^[0-9a-f]{64}$/;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

describe("generateSessionToken", () => {
  it("returns a non-empty string", () => {
    expect(generateSessionToken().length).toBeGreaterThan(0);
  });

  it("returns a sufficiently long token (32 random bytes, base64url)", () => {
    // 32 Bytes base64url-kodiert sind 43 Zeichen (ohne Padding).
    expect(generateSessionToken().length).toBeGreaterThanOrEqual(40);
  });

  it("returns a base64url-safe string (no +, /, or = characters)", () => {
    expect(generateSessionToken()).toMatch(BASE64URL_PATTERN);
  });

  it("returns a different token on every call", () => {
    expect(generateSessionToken()).not.toBe(generateSessionToken());
  });
});

describe("hashSessionToken", () => {
  it("is deterministic: the same input produces the same output", () => {
    const token = generateSessionToken();
    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
  });

  it("produces different output for different input", () => {
    expect(hashSessionToken("token-a")).not.toBe(hashSessionToken("token-b"));
  });

  it("looks like a hex-encoded SHA-256 digest (64 hex characters)", () => {
    expect(hashSessionToken(generateSessionToken())).toMatch(HEX_SHA256_PATTERN);
  });
});
