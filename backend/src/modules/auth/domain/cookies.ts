/**
 * Session-Cookie: Name, Attribute und manuelles Parsen des rohen
 * `Cookie`-Request-Headers (HC-03.4, ADR-007,
 * docs/specs/Authentifizierung.md, Abschnitt "Sichere Cookies und
 * Sicherheitsheader (Konzept)").
 *
 * Bewusst keine `cookie-parser`-Abhängigkeit (ADR-006: keine neue
 * Abhängigkeit ohne konkreten Bedarf) — diese Anwendung kennt genau einen
 * Cookie-Namen, ein minimales manuelles Parsen genügt vollständig.
 */
export const SESSION_COOKIE_NAME = "healthchron_session";

type SessionCookieAttributes = {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "strict";
  maxAge: number;
  path: string;
};

export interface SessionCookieOptions {
  nodeEnv: string;
  maxAgeMs: number;
}

/**
 * Baut die Cookie-Zuweisung für eine erfolgreiche Anmeldung. Rückgabeform
 * ist direkt als `res.cookie(result.name, result.value, result.options)`
 * verwendbar (Express-Signatur). `Secure` nur in Produktion (ADR-007: lokale
 * Entwicklung läuft üblicherweise ohne HTTPS), `SameSite=Strict` ohne
 * erkannten Cross-Site-Bedarf (ADR-007, bestätigt). Die Gültigkeitsdauer
 * (`maxAgeMs`) kommt vom Aufrufer — Sitzungsdauern sind konfigurationsgetrieben,
 * nicht hier hartkodiert.
 */
export function buildSessionCookie(
  token: string,
  options: SessionCookieOptions,
): { name: string; value: string; options: SessionCookieAttributes } {
  return {
    name: SESSION_COOKIE_NAME,
    value: token,
    options: {
      httpOnly: true,
      secure: options.nodeEnv === "production",
      sameSite: "strict",
      maxAge: options.maxAgeMs,
      path: "/",
    },
  };
}

/**
 * Baut die Cookie-Zuweisung zum Löschen des Session-Cookies beim Logout:
 * gleiche Attribute wie beim Setzen (sonst löscht der Browser das Cookie
 * nicht zuverlässig), aber leerer Wert und sofortiger Ablauf.
 */
export function buildExpiredSessionCookie(nodeEnv: string): {
  name: string;
  value: string;
  options: SessionCookieAttributes;
} {
  return {
    name: SESSION_COOKIE_NAME,
    value: "",
    options: {
      httpOnly: true,
      secure: nodeEnv === "production",
      sameSite: "strict",
      maxAge: 0,
      path: "/",
    },
  };
}

/**
 * Parst den rohen `Cookie`-Request-Header (`name1=value1; name2=value2`) und
 * liefert den Wert von `SESSION_COOKIE_NAME`, oder `undefined` falls
 * Header/Cookie fehlt oder der Header nicht sinnvoll auswertbar ist.
 * Bewusst defensiv: ein fehlerhafter Header führt nie zu einer Exception,
 * nur zu `undefined`.
 */
export function readSessionCookie(cookieHeader: string | undefined): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }

  for (const part of cookieHeader.split(";")) {
    const separatorIndex = part.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }

    const name = part.slice(0, separatorIndex).trim();
    if (name !== SESSION_COOKIE_NAME) {
      continue;
    }

    const rawValue = part.slice(separatorIndex + 1).trim();
    try {
      return decodeURIComponent(rawValue);
    } catch {
      return undefined;
    }
  }

  return undefined;
}
