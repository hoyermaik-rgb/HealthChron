/**
 * Auth-Contracts (HC-03.4, docs/specs/Authentifizierung.md). Gleiches Muster
 * wie health.ts/version.ts/config.ts: reine Typinterfaces, keine Laufzeitlogik.
 */
export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  user: {
    id: string;
    username: string;
  };
  csrfToken: string;
}

export interface SessionResponse {
  user: {
    id: string;
    username: string;
  };
}
