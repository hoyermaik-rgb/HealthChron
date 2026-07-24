import { describe, it, expect } from "vitest";
import { isSameOriginRequest } from "../../../src/modules/auth/domain/originCheck";

describe("isSameOriginRequest", () => {
  it("returns true when the Origin header host matches the request host", () => {
    expect(
      isSameOriginRequest({
        originHeader: "https://app.example.com",
        requestHost: "app.example.com",
      }),
    ).toBe(true);
  });

  it("returns false when the Origin header host does not match the request host", () => {
    expect(
      isSameOriginRequest({
        originHeader: "https://evil.example.com",
        requestHost: "app.example.com",
      }),
    ).toBe(false);
  });

  it("falls back to the Referer header when Origin is absent", () => {
    expect(
      isSameOriginRequest({
        refererHeader: "https://app.example.com/login",
        requestHost: "app.example.com",
      }),
    ).toBe(true);
  });

  it("prefers Origin over Referer when both are present and disagree", () => {
    expect(
      isSameOriginRequest({
        originHeader: "https://app.example.com",
        refererHeader: "https://evil.example.com/",
        requestHost: "app.example.com",
      }),
    ).toBe(true);
  });

  it("returns false when neither Origin nor Referer is present", () => {
    expect(isSameOriginRequest({ requestHost: "app.example.com" })).toBe(false);
  });

  it("returns false for an unparsable Origin header instead of throwing", () => {
    expect(() =>
      isSameOriginRequest({ originHeader: "not a url", requestHost: "app.example.com" }),
    ).not.toThrow();
    expect(isSameOriginRequest({ originHeader: "not a url", requestHost: "app.example.com" })).toBe(
      false,
    );
  });

  it("returns false for an unparsable Referer header instead of throwing", () => {
    expect(
      isSameOriginRequest({ refererHeader: "not a url", requestHost: "app.example.com" }),
    ).toBe(false);
  });

  it("matches hosts including the port, so a different port counts as cross-origin", () => {
    expect(
      isSameOriginRequest({
        originHeader: "https://app.example.com:8080",
        requestHost: "app.example.com",
      }),
    ).toBe(false);
  });
});
