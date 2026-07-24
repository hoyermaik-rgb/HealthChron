import type { NextFunction, Request, RequestHandler, Response } from "express";

export interface SecurityHeadersConfig {
  nodeEnv: string;
}

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

/**
 * Zentrale Sicherheitsheader-Middleware (HC-03.5, docs/SICHERHEIT.md,
 * OWASP Secure Headers Project), auf jede Antwort angewendet — global in
 * `app.ts` eingehängt (nicht pro Route), damit kein Endpunkt versehentlich
 * ausgelassen wird.
 *
 * Reines `res.setHeader(...)`, keine neue Abhängigkeit (kein `helmet`,
 * ADR-006: keine Abhängigkeit ohne konkreten Bedarf) — die benötigte
 * Header-Liste ist klein genug für eine eigene, wenige-Zeilen-Middleware.
 *
 * `img-src ... data:`: Der aktuelle Vite-Frontend-Build enthält keine
 * `data:`-URIs, die Direktive ist eine geringfügige, risikoarme
 * Vorwärtsabsicherung für künftige Inline-Icons/-Bilder (nur `img-src`
 * betroffen, nicht `script-src`) und kann bei Bedarf entfernt werden.
 *
 * `Strict-Transport-Security` nur in Produktion: In Entwicklung läuft der
 * Server üblicherweise ohne HTTPS (siehe `cookies.ts`, gleiches Muster
 * `secure: nodeEnv === "production"`), HSTS würde dort lokale
 * HTTP-Zugriffe zukünftig im Browser sperren.
 *
 * `Cache-Control: no-store` ausschließlich für `/api/auth/*`: Diese
 * Middleware hängt global in `app.ts`, prüft den Pfad daher selbst statt
 * sich auf eine Router-Mount-Grenze zu verlassen — Health/Version/Config
 * und die ausgelieferte Frontend-Shell bekommen weiterhin die übrigen
 * Header, aber kein erzwungenes `no-store`.
 */
export function createSecurityHeadersMiddleware(config: SecurityHeadersConfig): RequestHandler {
  return function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction): void {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    res.setHeader("Permissions-Policy", "geolocation=(), camera=(), microphone=(), payment=()");
    res.setHeader("Content-Security-Policy", CONTENT_SECURITY_POLICY);

    if (config.nodeEnv === "production") {
      res.setHeader("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
    }

    if (req.path.startsWith("/api/auth")) {
      res.setHeader("Cache-Control", "no-store");
    }

    next();
  };
}
