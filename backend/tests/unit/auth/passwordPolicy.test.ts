import { describe, it, expect } from "vitest";
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  validatePassword,
} from "../../../src/modules/auth/domain/passwordPolicy";
import { ValidationError } from "../../../src/modules/auth/domain/errors";

describe("validatePassword", () => {
  it("accepts a valid passphrase", () => {
    expect(() => validatePassword("correct horse battery staple")).not.toThrow();
  });

  it("accepts a passphrase exactly at the minimum length", () => {
    expect(() => validatePassword("a".repeat(PASSWORD_MIN_LENGTH))).not.toThrow();
  });

  it("rejects a passphrase one character below the minimum length", () => {
    expect(() => validatePassword("a".repeat(PASSWORD_MIN_LENGTH - 1))).toThrow(ValidationError);
  });

  it("accepts a passphrase exactly at the maximum length", () => {
    expect(() => validatePassword("a".repeat(PASSWORD_MAX_LENGTH))).not.toThrow();
  });

  it("rejects a passphrase one character above the maximum length", () => {
    expect(() => validatePassword("a".repeat(PASSWORD_MAX_LENGTH + 1))).toThrow(ValidationError);
  });

  it("rejects an empty password", () => {
    expect(() => validatePassword("")).toThrow(ValidationError);
  });

  it("accepts unicode passphrases (emoji, CJK, umlauts)", () => {
    expect(() => validatePassword("Gänseblümchen🌼日本語のパスフレーズ123")).not.toThrow();
  });

  it("does not silently truncate: a password just above the maximum length is rejected, not shortened", () => {
    const tooLong = "a".repeat(PASSWORD_MAX_LENGTH + 10);
    expect(() => validatePassword(tooLong)).toThrow(ValidationError);
  });

  it("does not reject or alter a password that is only whitespace, as long as it meets the length requirement", () => {
    expect(() => validatePassword(" ".repeat(PASSWORD_MIN_LENGTH))).not.toThrow();
  });

  it("does not force mixed character classes", () => {
    expect(() => validatePassword("aaaaaaaaaaaaaaaaaaaaaa")).not.toThrow();
  });
});
