import type { HealthResponse } from "./health";
import type { VersionResponse } from "./version";
import type { PublicConfigResponse } from "./config";
import type { LoginResponse, SessionResponse } from "./auth";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isHealthResponse(value: unknown): value is HealthResponse {
  if (!isRecord(value)) return false;
  if (value.status !== "ok" && value.status !== "error") return false;
  if (value.service !== "healthchron") return false;
  if (typeof value.version !== "string") return false;
  if (!isRecord(value.database)) return false;
  return value.database.status === "ok" || value.database.status === "error";
}

export function isVersionResponse(value: unknown): value is VersionResponse {
  if (!isRecord(value)) return false;
  return (
    value.name === "HealthChron" &&
    typeof value.version === "string" &&
    typeof value.environment === "string"
  );
}

export function isPublicConfigResponse(value: unknown): value is PublicConfigResponse {
  if (!isRecord(value)) return false;
  if (value.applicationName !== "HealthChron") return false;
  if (typeof value.version !== "string") return false;
  if (typeof value.environment !== "string") return false;
  if (!isRecord(value.features)) return false;
  const { paperless, authentication, pwa } = value.features;
  return (
    typeof paperless === "boolean" &&
    typeof authentication === "boolean" &&
    typeof pwa === "boolean"
  );
}

export function isLoginResponse(value: unknown): value is LoginResponse {
  if (!isRecord(value)) return false;
  if (!isRecord(value.user)) return false;
  if (typeof value.user.id !== "string") return false;
  if (typeof value.user.username !== "string") return false;
  return typeof value.csrfToken === "string";
}

export function isSessionResponse(value: unknown): value is SessionResponse {
  if (!isRecord(value)) return false;
  if (!isRecord(value.user)) return false;
  if (typeof value.user.id !== "string") return false;
  return typeof value.user.username === "string";
}
