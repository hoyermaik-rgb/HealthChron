import { describe, it, expect } from "vitest";
import { generateId } from "../../src/services/id";

const UUIDV7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("generateId", () => {
  it("produces a valid UUIDv7 (format and version/variant nibbles)", () => {
    const id = generateId();
    expect(id).toMatch(UUIDV7_PATTERN);
  });

  it("produces unique ids across many calls", () => {
    const ids = new Set(Array.from({ length: 2000 }, () => generateId()));
    expect(ids.size).toBe(2000);
  });

  it("produces ids whose time prefix increases across a real time gap", async () => {
    const first = generateId();
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = generateId();
    // UUIDv7: die ersten 48 Bit sind ein Unix-Millisekunden-Zeitstempel, hex-kodiert
    // in den ersten beiden Gruppen — bei ausreichendem zeitlichen Abstand aufsteigend.
    const firstTimePrefix = first.replace(/-/g, "").slice(0, 12);
    const secondTimePrefix = second.replace(/-/g, "").slice(0, 12);
    expect(secondTimePrefix >= firstTimePrefix).toBe(true);
  });
});
