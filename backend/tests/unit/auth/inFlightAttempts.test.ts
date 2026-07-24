import { describe, it, expect } from "vitest";
import { createInFlightAttemptTracker } from "../../../src/modules/auth/domain/inFlightAttempts";

describe("createInFlightAttemptTracker", () => {
  it("returns 0 for a key that was never reserved", () => {
    const tracker = createInFlightAttemptTracker();
    expect(tracker.get("unknown")).toBe(0);
  });

  it("increments on reserve and decrements on release", () => {
    const tracker = createInFlightAttemptTracker();
    tracker.reserve("a");
    tracker.reserve("a");
    expect(tracker.get("a")).toBe(2);

    tracker.release("a");
    expect(tracker.get("a")).toBe(1);

    tracker.release("a");
    expect(tracker.get("a")).toBe(0);
  });

  it("keeps counts for different keys independent", () => {
    const tracker = createInFlightAttemptTracker();
    tracker.reserve("a");
    tracker.reserve("b");
    tracker.reserve("b");

    expect(tracker.get("a")).toBe(1);
    expect(tracker.get("b")).toBe(2);
  });

  it("does not go negative when released more often than reserved", () => {
    const tracker = createInFlightAttemptTracker();
    tracker.release("a");
    tracker.release("a");
    expect(tracker.get("a")).toBe(0);
  });
});
