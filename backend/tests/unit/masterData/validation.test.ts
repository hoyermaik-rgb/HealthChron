import { describe, it, expect } from "vitest";
import {
  FIELD_MAX_LENGTH,
  requireNonEmpty,
  validateCountryCode,
  validateDateOnly,
  validateDateRange,
  validateEmail,
  validateMaxLength,
  validateUiColor,
  validateWebsite,
} from "../../../src/modules/masterData/domain/validation";
import { ValidationError } from "../../../src/modules/masterData/domain/errors";

describe("requireNonEmpty", () => {
  it("accepts a non-empty value", () => {
    expect(requireNonEmpty("Max", "firstName", 200)).toBe("Max");
  });

  it("rejects an empty string", () => {
    expect(() => requireNonEmpty("", "firstName", 200)).toThrow(ValidationError);
  });

  it("rejects a value consisting only of whitespace", () => {
    expect(() => requireNonEmpty("   ", "firstName", 200)).toThrow(ValidationError);
  });

  it("rejects a value exceeding the maximum length", () => {
    expect(() => requireNonEmpty("a".repeat(201), "firstName", 200)).toThrow(ValidationError);
  });
});

describe("validateMaxLength", () => {
  it("accepts a value within the limit", () => {
    expect(validateMaxLength("abc", "notes", 10)).toBe("abc");
  });

  it("rejects a value exceeding the limit", () => {
    expect(() => validateMaxLength("a".repeat(11), "notes", 10)).toThrow(ValidationError);
  });
});

describe("validateEmail", () => {
  it.each(["max.muster@example.com", "a@b.de", "first.last+tag@sub.example.co"])(
    "accepts %s",
    (email) => {
      expect(() => validateEmail(email)).not.toThrow();
    },
  );

  it.each(["not-an-email", "missing-at.com", "@no-local.de", "no-domain@", "no-dot@example"])(
    "rejects %s",
    (email) => {
      expect(() => validateEmail(email)).toThrow(ValidationError);
    },
  );

  it("rejects an email exceeding the maximum length", () => {
    const longLocal = "a".repeat(FIELD_MAX_LENGTH.email);
    expect(() => validateEmail(`${longLocal}@example.com`)).toThrow(ValidationError);
  });
});

describe("validateUiColor", () => {
  it.each(["#1a2b3c", "#ABCDEF", "#000000", "#ffffff"])("accepts %s", (color) => {
    expect(() => validateUiColor(color)).not.toThrow();
  });

  it.each(["blue", "#12345", "#gggggg", "123456", "#1234567"])("rejects %s", (color) => {
    expect(() => validateUiColor(color)).toThrow(ValidationError);
  });
});

describe("validateCountryCode", () => {
  it.each(["DE", "de", "US", "gb"])("accepts %s", (code) => {
    expect(() => validateCountryCode(code)).not.toThrow();
  });

  it.each(["DEU", "D", "12", ""])("rejects %s", (code) => {
    expect(() => validateCountryCode(code)).toThrow(ValidationError);
  });
});

describe("validateWebsite", () => {
  it.each(["https://example.com", "http://sub.example.com/path?query=1"])("accepts %s", (url) => {
    expect(() => validateWebsite(url)).not.toThrow();
  });

  it("rejects a non-URL string", () => {
    expect(() => validateWebsite("not a url")).toThrow(ValidationError);
  });

  it("rejects a non-http(s) protocol", () => {
    expect(() => validateWebsite("ftp://example.com")).toThrow(ValidationError);
  });
});

describe("validateDateOnly", () => {
  it("accepts a valid calendar date", () => {
    expect(validateDateOnly("2026-01-01", "validFrom")).toBe("2026-01-01");
  });

  it.each(["2026-1-1", "2026/01/01", "not-a-date", "2026-01-01T00:00:00Z"])(
    "rejects %s",
    (value) => {
      expect(() => validateDateOnly(value, "validFrom")).toThrow(ValidationError);
    },
  );

  it("rejects a syntactically shaped but impossible calendar date", () => {
    expect(() => validateDateOnly("2026-02-30", "validFrom")).toThrow(ValidationError);
  });
});

describe("validateDateRange", () => {
  it("accepts an open-ended range (validUntil = null)", () => {
    expect(() => validateDateRange("2026-01-01", null, "validFrom", "validUntil")).not.toThrow();
  });

  it("accepts validUntil equal to validFrom", () => {
    expect(() =>
      validateDateRange("2026-01-01", "2026-01-01", "validFrom", "validUntil"),
    ).not.toThrow();
  });

  it("accepts validUntil after validFrom", () => {
    expect(() =>
      validateDateRange("2026-01-01", "2026-06-30", "validFrom", "validUntil"),
    ).not.toThrow();
  });

  it("rejects validUntil before validFrom", () => {
    expect(() => validateDateRange("2026-06-30", "2026-01-01", "validFrom", "validUntil")).toThrow(
      ValidationError,
    );
  });
});
