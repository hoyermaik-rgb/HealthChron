import { describe, it, expect } from "vitest";
import {
  isRateLimited,
  computeRetryAfterSeconds,
} from "../../../src/modules/auth/domain/rateLimit";

const CONFIG = {
  userMaxFailures: 5,
  userWindowMinutes: 15,
  sourceMaxAttempts: 20,
  sourceWindowMinutes: 15,
};

describe("isRateLimited", () => {
  it("returns false when both counts are below their thresholds", () => {
    expect(isRateLimited({ userFailures: 4, sourceAttempts: 19 }, CONFIG)).toBe(false);
  });

  it("returns true once userFailures reaches userMaxFailures", () => {
    expect(isRateLimited({ userFailures: 5, sourceAttempts: 0 }, CONFIG)).toBe(true);
  });

  it("returns true once sourceAttempts reaches sourceMaxAttempts", () => {
    expect(isRateLimited({ userFailures: 0, sourceAttempts: 20 }, CONFIG)).toBe(true);
  });

  it("returns true when both thresholds are exceeded", () => {
    expect(isRateLimited({ userFailures: 100, sourceAttempts: 100 }, CONFIG)).toBe(true);
  });

  it("returns false at exactly one below each threshold", () => {
    expect(isRateLimited({ userFailures: 4, sourceAttempts: 19 }, CONFIG)).toBe(false);
  });
});

describe("computeRetryAfterSeconds", () => {
  it("returns the larger of the two window lengths, converted to seconds", () => {
    expect(computeRetryAfterSeconds(CONFIG)).toBe(15 * 60);
  });

  it("picks userWindowMinutes when it is the larger window", () => {
    expect(
      computeRetryAfterSeconds({ ...CONFIG, userWindowMinutes: 30, sourceWindowMinutes: 15 }),
    ).toBe(30 * 60);
  });

  it("picks sourceWindowMinutes when it is the larger window", () => {
    expect(
      computeRetryAfterSeconds({ ...CONFIG, userWindowMinutes: 15, sourceWindowMinutes: 45 }),
    ).toBe(45 * 60);
  });
});
