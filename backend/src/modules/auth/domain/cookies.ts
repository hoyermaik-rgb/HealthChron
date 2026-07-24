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
const SESSION_COOKIE_NAME_BASE = "healthchron_session";
const SESSION_COOKIE_NAME_HOST_PREFIXED = "__Host-healthchron_session";

/**
 * Der `__Host-`-Präfix (HC-03.5) erzwingt browserseitig zusätzlich
 * `Secure`, `Path=/` und das Fehlen eines `Domain`-Attributs — ein
 * zusätzliches, vom Browser selbst durchgesetztes Sicherheitsnetz. Er wird
 * bewusst NUR in Produktion verwendet (an denselben `nodeEnv`-Schalter
 * gekoppelt wie das bestehende `secure`-Attribut unten): Browser verwerfen
 * `__Host-`-Cookies stillschweigend, wenn `Secure` nicht gesetzt ist, und
 * die lokale Entwicklung/Tests läuft bewusst ohne HTTPS. Diese Kopplung
 * erfüllt die Vorgabe "nur wenn sauber mit Entwicklungs-, Test- und
 * Produktionsbetrieb vereinbar" — in Dev/Test bleibt der Cookie-Name
 * unverändert, keine Verhaltensänderung dort.
 */
export function getSessionCookieName(nodeEnv: string): string {
  return nodeEnv === "production" ? SESSION_COOKIE_NAME_HOST_PREFIXED : SESSION_COOKIE_NAME_BASE;
}

/**
 * Rückwärtskompatibler Export des Dev-/Test-Cookie-Namens (HC-03.4-Tests
 * importieren diese Konstante direkt). Unverändert gültig, da Tests mit
 * `nodeEnv !== "production"` laufen und dort weiterhin der unpräfixierte
 * Name verwendet wird — neue, umgebungsabhängige Stellen sollten
 * `getSessionCookieName(nodeEnv)` verwenden, nicht diese Konstante.
 */
export const SESSION_COOKIE_NAME = SESSION_COOKIE_NAME_BASE;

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
    name: getSessionCookieName(options.nodeEnv),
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
    name: getSessionCookieName(nodeEnv),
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
 * liefert den Wert des zu `nodeEnv` passenden Session-Cookie-Namens (siehe
 * `getSessionCookieName`), oder `undefined` falls Header/Cookie fehlt oder
 * der Header nicht sinnvoll auswertbar ist. Bewusst defensiv: ein
 * fehlerhafter Header führt nie zu einer Exception, nur zu `undefined`.
 */
export function readSessionCookie(
  cookieHeader: string | undefined,
  nodeEnv: string,
): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }

  const expectedName = getSessionCookieName(nodeEnv);

  for (const part of cookieHeader.split(";")) {
    const separatorIndex = part.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }

    const name = part.slice(0, separatorIndex).trim();
    if (name !== expectedName) {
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
