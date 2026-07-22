import { describe, it, expect } from "vitest";
import { isHealthResponse, isVersionResponse, isPublicConfigResponse } from "@healthchron/shared";

describe("public API contracts", () => {
  it("accepts a valid HealthResponse", () => {
    expect(
      isHealthResponse({
        status: "ok",
        service: "healthchron",
        version: "0.1.0",
        database: { status: "ok" },
      }),
    ).toBe(true);
  });

  it("rejects an invalid HealthResponse", () => {
    expect(isHealthResponse({ status: "unknown" })).toBe(false);
    expect(isHealthResponse(null)).toBe(false);
    expect(isHealthResponse({ status: "ok", service: "healthchron", version: "0.1.0" })).toBe(
      false,
    );
  });

  it("accepts a valid VersionResponse", () => {
    expect(
      isVersionResponse({ name: "HealthChron", version: "0.1.0", environment: "development" }),
    ).toBe(true);
  });

  it("rejects an invalid VersionResponse", () => {
    expect(isVersionResponse({ name: "Wrong", version: "0.1.0", environment: "development" })).toBe(
      false,
    );
  });

  it("accepts a valid PublicConfigResponse", () => {
    expect(
      isPublicConfigResponse({
        applicationName: "HealthChron",
        version: "0.1.0",
        environment: "development",
        features: { paperless: false, authentication: false, pwa: false },
      }),
    ).toBe(true);
  });

  it("rejects a PublicConfigResponse missing the features block", () => {
    expect(
      isPublicConfigResponse({
        applicationName: "HealthChron",
        version: "0.1.0",
        environment: "development",
      }),
    ).toBe(false);
  });
});
