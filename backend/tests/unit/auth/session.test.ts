import { describe, it, expect } from "vitest";
import { isSessionValid } from "../../../src/modules/auth/domain/session";

const CREATED_AT = "2026-01-01T00:00:00.000Z";
const IDLE_EXPIRES_AT = "2026-01-01T00:30:00.000Z";
const ABSOLUTE_EXPIRES_AT = "2026-01-01T12:00:00.000Z";
const NOW = "2026-01-01T00:10:00.000Z";

function baseSession(overrides: Partial<Parameters<typeof isSessionValid>[0]> = {}) {
  return {
    revokedAt: null,
    idleExpiresAt: IDLE_EXPIRES_AT,
    absoluteExpiresAt: ABSOLUTE_EXPIRES_AT,
    ...overrides,
  };
}

describe("isSessionValid", () => {
  it("is true when not revoked, before idle expiry, before absolute expiry, and the user is active", () => {
    expect(isSessionValid(baseSession(), true, NOW)).toBe(true);
  });

  it("is false when the session is revoked, even if everything else is valid", () => {
    expect(isSessionValid(baseSession({ revokedAt: CREATED_AT }), true, NOW)).toBe(false);
  });

  it("is false when now is at or past the idle expiry", () => {
    expect(isSessionValid(baseSession(), true, IDLE_EXPIRES_AT)).toBe(false);
  });

  it("is false when now is at or past the absolute expiry", () => {
    expect(isSessionValid(baseSession(), true, ABSOLUTE_EXPIRES_AT)).toBe(false);
  });

  it("is false when the associated user is not active", () => {
    expect(isSessionValid(baseSession(), false, NOW)).toBe(false);
  });
});
