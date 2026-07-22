export interface PublicConfigResponse {
  applicationName: "HealthChron";
  version: string;
  environment: string;
  features: {
    paperless: boolean;
    authentication: boolean;
    pwa: boolean;
  };
}
