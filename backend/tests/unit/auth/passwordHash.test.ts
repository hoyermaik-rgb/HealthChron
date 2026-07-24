import { describe, it, expect } from "vitest";
import { hash } from "argon2";
import {
  ARGON2_OPTIONS,
  hashPassword,
  passwordNeedsRehash,
  verifyPassword,
} from "../../../src/modules/auth/domain/passwordHash";

describe("hashPassword / verifyPassword", () => {
  it("produces a hash that does not contain the plaintext password", async () => {
    const password = "correct horse battery staple";
    const hashed = await hashPassword(password);
    expect(hashed).not.toContain(password);
  });

  it("produces an argon2id PHC string", async () => {
    const hashed = await hashPassword("correct horse battery staple");
    expect(hashed.startsWith("$argon2id$")).toBe(true);
  });

  it("produces two different hashes for the same password (random salt)", async () => {
    const password = "correct horse battery staple";
    const first = await hashPassword(password);
    const second = await hashPassword(password);
    expect(first).not.toBe(second);
  });

  it("accepts the correct password", async () => {
    const password = "correct horse battery staple";
    const hashed = await hashPassword(password);
    expect(await verifyPassword(hashed, password)).toBe(true);
  });

  it("rejects an incorrect password", async () => {
    const hashed = await hashPassword("correct horse battery staple");
    expect(await verifyPassword(hashed, "wrong password entirely")).toBe(false);
  });

  it("handles a malformed hash in a controlled way (returns false, does not throw)", async () => {
    await expect(verifyPassword("not-a-valid-phc-string", "anything")).resolves.toBe(false);
  });

  it("handles an empty hash in a controlled way (returns false, does not throw)", async () => {
    await expect(verifyPassword("", "anything")).resolves.toBe(false);
  });
});

describe("passwordNeedsRehash", () => {
  it("returns false for a hash produced with the current ARGON2_OPTIONS", async () => {
    const hashed = await hashPassword("correct horse battery staple");
    expect(passwordNeedsRehash(hashed)).toBe(false);
  });

  it("returns true for a hash produced with weaker parameters", async () => {
    const legacyHash = await hash("correct horse battery staple", {
      ...ARGON2_OPTIONS,
      timeCost: 1,
      memoryCost: 1024,
    });
    expect(passwordNeedsRehash(legacyHash)).toBe(true);
  });
});
