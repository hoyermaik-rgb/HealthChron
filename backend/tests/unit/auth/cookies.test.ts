import { describe, it, expect } from "vitest";
import {
  SESSION_COOKIE_NAME,
  buildExpiredSessionCookie,
  buildSessionCookie,
  getSessionCookieName,
  readSessionCookie,
} from "../../../src/modules/auth/domain/cookies";

describe("buildSessionCookie", () => {
  it("always sets httpOnly, sameSite=strict, and path=/", () => {
    const cookie = buildSessionCookie("token-value", { nodeEnv: "development", maxAgeMs: 1000 });
    expect(cookie.options.httpOnly).toBe(true);
    expect(cookie.options.sameSite).toBe("strict");
    expect(cookie.options.path).toBe("/");
  });

  it("sets secure=true in production", () => {
    const cookie = buildSessionCookie("token-value", { nodeEnv: "production", maxAgeMs: 1000 });
    expect(cookie.options.secure).toBe(true);
  });

  it("sets secure=false outside production", () => {
    expect(
      buildSessionCookie("token-value", { nodeEnv: "development", maxAgeMs: 1000 }).options.secure,
    ).toBe(false);
    expect(
      buildSessionCookie("token-value", { nodeEnv: "test", maxAgeMs: 1000 }).options.secure,
    ).toBe(false);
  });

  it("sets maxAge to the passed maxAgeMs", () => {
    const cookie = buildSessionCookie("token-value", { nodeEnv: "development", maxAgeMs: 42_000 });
    expect(cookie.options.maxAge).toBe(42_000);
  });

  it("uses the session cookie name and the given token as value", () => {
    const cookie = buildSessionCookie("token-value", { nodeEnv: "development", maxAgeMs: 1000 });
    expect(cookie.name).toBe(SESSION_COOKIE_NAME);
    expect(cookie.value).toBe("token-value");
  });

  it("uses the unprefixed cookie name outside production", () => {
    expect(buildSessionCookie("token-value", { nodeEnv: "test", maxAgeMs: 1000 }).name).toBe(
      "healthchron_session",
    );
  });

  it("uses the __Host- prefixed cookie name in production", () => {
    expect(buildSessionCookie("token-value", { nodeEnv: "production", maxAgeMs: 1000 }).name).toBe(
      "__Host-healthchron_session",
    );
  });
});

describe("buildExpiredSessionCookie", () => {
  it("has an empty value and maxAge 0", () => {
    const cookie = buildExpiredSessionCookie("development");
    expect(cookie.value).toBe("");
    expect(cookie.options.maxAge).toBe(0);
  });

  it("keeps the same httpOnly/sameSite/path attributes as the set cookie", () => {
    const cookie = buildExpiredSessionCookie("development");
    expect(cookie.options.httpOnly).toBe(true);
    expect(cookie.options.sameSite).toBe("strict");
    expect(cookie.options.path).toBe("/");
  });

  it("sets secure=true in production and false otherwise", () => {
    expect(buildExpiredSessionCookie("production").options.secure).toBe(true);
    expect(buildExpiredSessionCookie("development").options.secure).toBe(false);
  });

  it("uses the __Host- prefixed cookie name in production and the plain name otherwise", () => {
    expect(buildExpiredSessionCookie("production").name).toBe("__Host-healthchron_session");
    expect(buildExpiredSessionCookie("development").name).toBe("healthchron_session");
  });
});

describe("getSessionCookieName", () => {
  it("returns the unprefixed name outside production", () => {
    expect(getSessionCookieName("development")).toBe("healthchron_session");
    expect(getSessionCookieName("test")).toBe("healthchron_session");
  });

  it("returns the __Host- prefixed name in production", () => {
    expect(getSessionCookieName("production")).toBe("__Host-healthchron_session");
  });
});

describe("readSessionCookie", () => {
  it("finds the session cookie among several other cookies", () => {
    expect(readSessionCookie("foo=bar; healthchron_session=abc123; other=x", "test")).toBe(
      "abc123",
    );
  });

  it("returns undefined for a missing header", () => {
    expect(readSessionCookie(undefined, "test")).toBeUndefined();
  });

  it("returns undefined when the cookie is not present", () => {
    expect(readSessionCookie("foo=bar; other=x", "test")).toBeUndefined();
  });

  it("handles a header with no '=' gracefully instead of throwing", () => {
    expect(() => readSessionCookie("garbage", "test")).not.toThrow();
    expect(readSessionCookie("garbage", "test")).toBeUndefined();
  });

  it("round-trips a URL-encoded value", () => {
    const encoded = encodeURIComponent("abc def+ghi");
    expect(readSessionCookie(`healthchron_session=${encoded}`, "test")).toBe("abc def+ghi");
  });

  it("looks for the __Host- prefixed name in production and ignores the unprefixed cookie", () => {
    expect(readSessionCookie("healthchron_session=unprefixed-value", "production")).toBeUndefined();
    expect(readSessionCookie("__Host-healthchron_session=prefixed-value", "production")).toBe(
      "prefixed-value",
    );
  });
});
