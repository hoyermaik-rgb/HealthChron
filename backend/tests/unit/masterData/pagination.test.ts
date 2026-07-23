import { describe, it, expect } from "vitest";
import {
  DEFAULT_PAGE_LIMIT,
  MAX_PAGE_LIMIT,
  resolvePageRequest,
  resolveSortDirection,
} from "../../../src/modules/masterData/domain/pagination";
import { ValidationError } from "../../../src/modules/masterData/domain/errors";

describe("resolvePageRequest", () => {
  it("applies default limit and offset when omitted", () => {
    expect(resolvePageRequest(undefined)).toEqual({ limit: DEFAULT_PAGE_LIMIT, offset: 0 });
  });

  it("accepts explicit limit and offset", () => {
    expect(resolvePageRequest({ limit: 5, offset: 10 })).toEqual({ limit: 5, offset: 10 });
  });

  it("accepts the maximum allowed limit", () => {
    expect(resolvePageRequest({ limit: MAX_PAGE_LIMIT }).limit).toBe(MAX_PAGE_LIMIT);
  });

  it("rejects a limit above the maximum", () => {
    expect(() => resolvePageRequest({ limit: MAX_PAGE_LIMIT + 1 })).toThrow(ValidationError);
  });

  it("rejects a limit of zero", () => {
    expect(() => resolvePageRequest({ limit: 0 })).toThrow(ValidationError);
  });

  it("rejects a negative limit", () => {
    expect(() => resolvePageRequest({ limit: -1 })).toThrow(ValidationError);
  });

  it("rejects a non-integer limit", () => {
    expect(() => resolvePageRequest({ limit: 1.5 })).toThrow(ValidationError);
  });

  it("rejects a negative offset", () => {
    expect(() => resolvePageRequest({ offset: -1 })).toThrow(ValidationError);
  });

  it("rejects a non-integer offset", () => {
    expect(() => resolvePageRequest({ offset: 1.5 })).toThrow(ValidationError);
  });
});

describe("resolveSortDirection", () => {
  it("defaults to asc when omitted", () => {
    expect(resolveSortDirection(undefined)).toBe("asc");
  });

  it("accepts asc and desc", () => {
    expect(resolveSortDirection("asc")).toBe("asc");
    expect(resolveSortDirection("desc")).toBe("desc");
  });

  it("rejects an invalid direction", () => {
    expect(() => resolveSortDirection("sideways" as never)).toThrow(ValidationError);
  });
});
