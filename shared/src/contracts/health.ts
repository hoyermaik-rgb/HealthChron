export interface HealthResponse {
  status: "ok" | "error";
  service: "healthchron";
  version: string;
  database: {
    status: "ok" | "error";
  };
}
