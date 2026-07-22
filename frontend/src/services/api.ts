import type { HealthResponse, VersionResponse, PublicConfigResponse } from "@healthchron/shared";

/**
 * Wird nur geworfen, wenn das Backend selbst nicht erreichbar ist (Netzwerkfehler).
 * Eine erreichbare Antwort mit z. B. database.status === "error" ist bewusst
 * KEIN Fehler auf dieser Ebene — sie wird ganz normal als Daten zurückgegeben,
 * damit die Seite den echten Datenbankstatus anzeigen kann statt ihn zu verschlucken.
 */
export class BackendUnreachableError extends Error {
  constructor(cause: unknown) {
    super("Backend nicht erreichbar");
    this.name = "BackendUnreachableError";
    this.cause = cause;
  }
}

async function getJson<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path);
  } catch (cause) {
    throw new BackendUnreachableError(cause);
  }
  return (await response.json()) as T;
}

export function fetchHealth(): Promise<HealthResponse> {
  return getJson<HealthResponse>("/api/health");
}

export function fetchVersion(): Promise<VersionResponse> {
  return getJson<VersionResponse>("/api/version");
}

export function fetchConfig(): Promise<PublicConfigResponse> {
  return getJson<PublicConfigResponse>("/api/config");
}
