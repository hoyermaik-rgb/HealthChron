import { describe, it, expect } from "vitest";
import { nowIso } from "../../src/services/time";

const ISO_UTC_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

describe("nowIso", () => {
  it("returns an ISO-8601 UTC timestamp ending in Z", () => {
    expect(nowIso()).toMatch(ISO_UTC_PATTERN);
  });

  it("returns non-decreasing timestamps over time", async () => {
    const first = nowIso();
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = nowIso();
    expect(second >= first).toBe(true);
  });
});
