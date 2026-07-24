import { timingSafeEqual } from "node:crypto";
import { hashCsrfToken } from "./csrfToken";

/**
 * CSRF-Token-Prüfung (HC-03.5, ADR-007, docs/specs/Authentifizierung.md,
 * Abschnitt "CSRF-Strategie (Konzept)"). Gegenstück zu `csrfToken.ts#hashCsrfToken`
 * (dort bewusst keine Prüffunktion, siehe Kommentar dort — das war HC-03.4-Scope).
 *
 * Anders als beim Session-Token (siehe sessionToken.ts, dort explizit KEIN
 * `timingSafeEqual` nötig, weil der Abgleich per Datenbank-Lookup läuft) ist
 * hier ein expliziter zeitkonstanter Vergleich nötig: Diese Prüfung läuft
 * nicht über eine indizierte DB-Abfrage, sondern direkt im Anwendungscode
 * gegen einen bereits geladenen Hash (die Sitzung ist zu diesem Zeitpunkt
 * längst über `sessionCheckMiddleware`/`SessionRepository.findValidByTokenHash`
 * geladen). Ein naiver `===`-Vergleich zweier Strings bricht bei der ersten
 * abweichenden Stelle ab und könnte einem Angreifer über feine
 * Zeitunterschiede erlauben, den Hash byteweise zu erraten — `timingSafeEqual`
 * vergleicht immer die volle Länge, unabhängig davon, wo die erste
 * Abweichung liegt.
 */
export function verifyCsrfToken(providedToken: string, storedCsrfTokenHash: string): boolean {
  // hashCsrfToken("") liefert weiterhin einen validen 64-Zeichen-Hex-Digest,
  // sodass `providedHash` in der Praxis immer 64 Zeichen lang ist. Der
  // Längenvergleich unten ist trotzdem kein Sonderfall-Verzicht, sondern ein
  // Robustheitsnetz: `timingSafeEqual` wirft (statt `false` zu liefern), wenn
  // die beiden Puffer unterschiedlich lang sind. Ohne diesen Vorab-Check
  // würde ein — nach aktuellem Schema/Code eigentlich unerreichbarer, aber
  // nicht denkbar unmöglicher — fehlerhaft gespeicherter `csrf_token_hash`
  // eine unbehandelte Exception (500) statt des kontrollierten 403 auslösen.
  // Der Längenvergleich selbst ist kein Timing-Seitenkanal auf das Geheimnis:
  // die Länge des gespeicherten Hashes ist ein fixes Format-Merkmal, kein
  // geheimer Wert.
  const providedHash = hashCsrfToken(providedToken);
  const providedBuffer = Buffer.from(providedHash, "utf8");
  const storedBuffer = Buffer.from(storedCsrfTokenHash, "utf8");

  if (providedBuffer.length !== storedBuffer.length) {
    return false;
  }

  return timingSafeEqual(providedBuffer, storedBuffer);
}
