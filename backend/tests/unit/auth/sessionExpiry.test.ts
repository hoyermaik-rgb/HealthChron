import { describe, it, expect } from "vitest";
import {
  addHoursIso,
  addMinutesIso,
  capIdleExpiry,
} from "../../../src/modules/auth/domain/sessionExpiry";

describe("addMinutesIso", () => {
  it("adds the given number of minutes to an ISO timestamp", () => {
    expect(addMinutesIso("2026-01-01T00:00:00.000Z", 30)).toBe("2026-01-01T00:30:00.000Z");
  });

  it("rolls over into the next hour/day when needed", () => {
    expect(addMinutesIso("2026-01-01T23:45:00.000Z", 30)).toBe("2026-01-02T00:15:00.000Z");
  });

  it("supports zero minutes (no change)", () => {
    expect(addMinutesIso("2026-01-01T00:00:00.000Z", 0)).toBe("2026-01-01T00:00:00.000Z");
  });
});

describe("addHoursIso", () => {
  it("adds the given number of hours to an ISO timestamp", () => {
    expect(addHoursIso("2026-01-01T00:00:00.000Z", 12)).toBe("2026-01-01T12:00:00.000Z");
  });

  it("rolls over into the next day when needed", () => {
    expect(addHoursIso("2026-01-01T18:00:00.000Z", 12)).toBe("2026-01-02T06:00:00.000Z");
  });
});

describe("capIdleExpiry", () => {
  it("returns the idle candidate when it is before the absolute expiry", () => {
    const idleCandidate = "2026-01-01T00:30:00.000Z";
    const absolute = "2026-01-01T12:00:00.000Z";
    expect(capIdleExpiry(idleCandidate, absolute)).toBe(idleCandidate);
  });

  it("returns the absolute expiry when the idle candidate is after it", () => {
    const idleCandidate = "2026-01-01T13:00:00.000Z";
    const absolute = "2026-01-01T12:00:00.000Z";
    expect(capIdleExpiry(idleCandidate, absolute)).toBe(absolute);
  });

  it("returns either value when they are equal (both are correct)", () => {
    const same = "2026-01-01T12:00:00.000Z";
    expect(capIdleExpiry(same, same)).toBe(same);
  });
});
