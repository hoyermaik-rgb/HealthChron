import { createHash, randomBytes } from "node:crypto";

/**
 * Session-Token-Erzeugung und -Hashing (HC-03.4, ADR-007,
 * docs/specs/Authentifizierung.md, Abschnitt "Sitzungsmodell (Konzept)").
 *
 * Das Klartext-Token geht ausschließlich in das Session-Cookie
 * (`cookies.ts`), niemals in die Datenbank. Gespeichert wird nur der
 * SHA-256-Hash (`sessions.session_token_hash`) — bewusst kein Argon2id:
 * Das Token stammt bereits aus einem CSPRNG mit voller 256-Bit-Entropie,
 * anders als ein von Menschen gewähltes Passwort gibt es hier nichts
 * "Schwaches", das durch absichtliche Langsamkeit geschützt werden müsste.
 * Ein schneller kryptographischer Hash genügt und ist Standardpraxis (siehe
 * OWASP Session Management Cheat Sheet); Argon2ids bewusste Langsamkeit
 * wäre auf jeder einzelnen authentifizierten Anfrage unnötiger Overhead.
 *
 * Kein `crypto.timingSafeEqual` beim späteren Abgleich nötig: Das Token
 * wird nirgendwo im Anwendungscode Byte für Byte verglichen. Es wird
 * gehasht und der Hash per indiziertem Datenbank-Gleichheitsvergleich
 * nachgeschlagen (`SessionRepository.findValidByTokenHash`) — "Vergleich
 * durch Lookup" statt "Vergleich durch String-Vergleich" ist das gängige
 * Mitigationsmuster gegen Timing-Angriffe in diesem Szenario. Diese
 * Begründung ist absichtlich explizit dokumentiert, damit niemand hier
 * versehentlich einen unnötigen konstantzeitigen Vergleich nachrüstet.
 */
export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
