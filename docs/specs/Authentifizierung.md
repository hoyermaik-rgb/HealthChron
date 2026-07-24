# Authentifizierung und Sitzungsverwaltung

## Status

Spezifiziert und Grundsatzstrategie entschieden (ADR-007). Datenbankschema und Migration seit HC-03.2 implementiert (`docs/fortschritt/HC-03.2.md`). Seit HC-03.3 sind CLI-Ersteinrichtung, Argon2id-Passwort-Hashing und CLI-Passwort-Wiederherstellung implementiert (`docs/fortschritt/HC-03.3.md`). Seit HC-03.4 sind Login-API, Logout (inkl. „auf allen Geräten"), Sitzungsprüfungs-Middleware, Session-/CSRF-Token-Erzeugung und sichere Cookies implementiert (`docs/fortschritt/HC-03.4.md`). Seit HC-03.5 sind CSRF-Prüfung, Rate Limiting und Sicherheitsheader implementiert (`docs/fortschritt/HC-03.5.md`) — **diese Spezifikation gilt damit vollständig umgesetzt, Phase HC-03 ist abgeschlossen.** Weiterhin keine Benutzeroberfläche (Login-Weboberfläche ist kein Teil eines bisher abgeschlossenen Schritts).

## Zugehöriger Roadmap-Schritt

HC-03 — Authentifizierung und Sicherheit (`docs/ROADMAP.md`). Diese Spezifikation ist die Grundlage für:

- HC-03.2 — Benutzer- und Sitzungsschema (Datenbankschema, Migration)
- HC-03.3 — Setup- und Passwortverwaltung (CLI-Ersteinrichtung, Argon2id, Passwort-Wiederherstellung)
- HC-03.4 — Login, Logout und Sitzungsprüfung
- HC-03.5 — CSRF, Rate Limiting und Sicherheitsheader

Siehe `docs/ROADMAP.md`, Abschnitt „Hinweis zur Abgrenzung von HC-03", für die Re-Skalierung der Teilaufgaben gegenüber der ursprünglichen Nummerierung.

## Ziel

Fachliche und technische Grundlage für Benutzeranmeldung, sichere Sitzungsverwaltung und Schutz vor Brute-Force-Angriffen, wie in `docs/SICHERHEIT.md` gefordert. Ergebnis dieses Schritts ist ausschließlich diese Spezifikation zusammen mit ADR-007 als Entscheidungsgrundlage für die spätere Implementierung.

## Begriffe und Abgrenzung

- **Benutzer** (`users`) — ein lokales Konto mit Anmeldenamen und Passwort-Hash. HealthChron ist zunächst eine Einzelnutzeranwendung (ADR-002); die Datenbank kann technisch mehrere Benutzer aufnehmen, die Erstellung des ersten/einzigen aktiven Kontos wird jedoch durch spätere Setup-Logik kontrolliert (siehe „Einzelnutzerregel").
- **Sitzung** (`sessions`) — eine serverseitig gespeicherte, angemeldete Sitzung, referenziert über ein zufälliges Session-Token, dessen Hash in der Datenbank liegt. Keine Sitzungsinformationen im Klartext, kein JWT.
- **Login-Versuch** (`login_attempts`) — ein datensparsamer Eintrag zur späteren Rate-Limit-Erkennung, ohne Klartext-Benutzername und ohne vollständige IP-Adresse.
- **CSRF-Token** — ein sitzungsgebundenes, serverseitig gehashtes Token gegen Cross-Site-Request-Forgery (Synchronizer-Token-Pattern, siehe ADR-007).
- **ChronSuite-Identität** (`external_identity_id`) — ein optionales, aktuell ungenutztes Feld an `users` zur späteren Zuordnung zu einer zentralen ChronSuite-Identität. Keine Abhängigkeit zu einem existierenden ChronCore-System.

Diese Spezifikation grenzt bewusst ab: Sie legt die fachliche und sicherheitstechnische Grundlage fest, modelliert aber keine Rollen, Berechtigungen, Gruppen, Mehrmandantenstrukturen, Passwort-Historie, API-Tokens, OAuth-Clients, externe Provider, Recovery-Codes oder MFA — diese sind ausdrücklich nicht Bestandteil von HC-03.

## Fachobjekte

1. Benutzer (`users`)
2. Sitzung (`sessions`)
3. Login-Versuch (`login_attempts`)

Eine optionale vierte Tabelle (`auth_settings`) ist nur bei eindeutiger technischer Notwendigkeit vorgesehen (zum Beispiel falls Rate-Limit-Schwellwerte oder Sitzungsdauer konfigurierbar in der Datenbank statt im Code liegen sollen) und wird erst in HC-03.2 final entschieden, falls überhaupt benötigt.

## Fachliche Anforderungen

- Es gibt zunächst genau ein aktives Benutzerkonto. Die Datenbank erzwingt das nicht als harte Constraint (das würde eine spätere ChronSuite-Mehrbenutzererweiterung unnötig erschweren), die Setup-Logik (HC-03.3) kontrolliert die Erstellung.
- Keine öffentliche Registrierung. Das erste Konto entsteht ausschließlich über ein CLI-Werkzeug (HC-03.3).
- Anmeldung erfolgt über Anmeldename und Passwort, nicht zwingend über eine E-Mail-Adresse.
- Sitzungen sind serverseitig gespeichert und jederzeit serverseitig widerrufbar (Grundlage für „Logout auf allen Geräten", `SICHERHEIT.md`).
- Jede Sitzung hat sowohl eine Leerlaufgrenze (Idle-Timeout) als auch eine absolute Höchstdauer.
- Jede zustandsändernde Anfrage einer angemeldeten Sitzung muss künftig gegen ein sitzungsgebundenes CSRF-Token geprüft werden können (Umsetzung erst HC-03.4/.5).
- Fehlgeschlagene Login-Versuche werden datensparsam erfasst, um späteres Rate Limiting zu ermöglichen, ohne Benutzerexistenz zu offenbaren oder Klartext-Benutzernamen zu speichern.
- Passwörter werden niemals im Klartext gespeichert oder geloggt. Passwort-Hashing selbst (Argon2id) ist nicht Bestandteil dieses Schritts.

## Sitzungsmodell (Konzept)

Eine Sitzung gilt als gültig, wenn:

```text
Sitzung nicht widerrufen
UND aktueller Zeitpunkt vor Idle-Ablauf
UND aktueller Zeitpunkt vor absolutem Ablauf
UND zugehöriger Benutzer aktiv
```

Diese Prüflogik wird erst in HC-03.4 implementiert, muss aber bereits im Datenbankschema (HC-03.2) durch die passenden Zeitfelder abbildbar sein: Erstellzeitpunkt, letzter Zugriff, Idle-Ablauf, absoluter Ablauf, optionaler Widerrufszeitpunkt.

Widerrufene Sitzungen werden zunächst nicht physisch gelöscht, um Auditierbarkeit zu erhalten (spätere Bereinigung als offener Punkt, siehe „Aufbewahrung und Bereinigung").

## Passwortstrategie (Konzept)

- Argon2id als Hash-Algorithmus (ADR-007), Bibliothek und konkrete Parameter (Speicher-/Zeitkosten, Parallelität) werden erst in HC-03.3 festgelegt.
- Kein separates Salt-Feld, sofern das gewählte Argon2id-Hashformat den Salt bereits enthält.
- Passwort-Wiederherstellung ausschließlich über ein CLI-Werkzeug mit administrativem Zugriff auf das selbst gehostete System, keine E-Mail-basierte Wiederherstellung (siehe ADR-007, Begründung „Local-First").
- Eine Passwort-Historie wird nicht geführt (ausdrücklich nicht Bestandteil von HC-03).

## CSRF-Strategie (Konzept)

- Sitzungsgebundenes Synchronizer-Token: Ein CSRF-Token wird pro Sitzung erzeugt, dessen Hash serverseitig gespeichert wird. Zustandsändernde Anfragen müssen das zugehörige Klartext-Token mitschicken, der Server vergleicht gegen den gespeicherten Hash.
- Kein Double-Submit-Cookie-Verfahren (siehe ADR-007, Begründung).
- Konkrete Umsetzung (Header- oder Formularfeld, Erzeugungszeitpunkt, Rotation) erst in HC-03.4/.5.

## Brute-Force-Schutz und Rate Limiting (Konzept)

- `login_attempts` liefert die Datengrundlage: Zeitpunkt, Erfolg/Misserfolg, datensparsame Fingerprints statt Klartext-Benutzername/IP-Adresse.
- Konkrete Rate-Limit-Schwellwerte, Sperrdauer und Fingerprint-Erzeugung werden erst in HC-03.5 festgelegt.
- Login-Versuche sind temporäre Sicherheitsdaten; eine Aufbewahrungsdauer und ein Bereinigungsjob werden erst mit der konkreten Rate-Limit-Implementierung (HC-03.5) festgelegt, nicht in diesem Schritt.

## Sichere Cookies und Sicherheitsheader (Konzept)

- Session-Cookie: `HttpOnly`, `Secure` in Produktion, `SameSite=Strict` als Ausgangspunkt (siehe ADR-007).
- Weitere Sicherheitsheader (zum Beispiel `Content-Security-Policy`, `X-Content-Type-Options`) werden erst in HC-03.5 konkret festgelegt.

## ChronSuite-Vorbereitung

`external_identity_id` an `users` ist eine optionale, aktuell ungenutzte Spalte zur späteren Zuordnung zu einer zentralen ChronSuite-Identität.

Verbindlich:

- Keine aktuelle Abhängigkeit von einem ChronCore-System.
- Keine Netzwerkverbindung, keine externe Validierung, keine automatische Befüllung.
- Kein Login über dieses Feld in Version 1.
- Die lokale `users.id` bleibt der maßgebliche Primärschlüssel; eine spätere Migration auf eine zentrale Identität soll ohne Bruch bestehender fachlicher Fremdschlüssel möglich sein.

Diese Entscheidung ist Teil von ADR-007 (`docs/ENTSCHEIDUNGEN.md`); ein separater ADR ist dafür nicht erforderlich, da es sich um eine vorbereitende, optionale Spalte handelt.

## ID- und Zeitstrategie

- Primärschlüssel aller hier spezifizierten Tabellen: UUIDv7 als TEXT, erzeugt über die bestehende `backend/src/services/id.ts` (dieselbe Strategie wie bei den technischen HC-01-Tabellen und den fachlichen HC-02-Stammdaten, siehe ADR-010).
- Zeitstempel: ISO-8601 in UTC als TEXT, wie in `backend/src/services/time.ts` (HC-01), keine neue Zeitbibliothek.
- Kein zweiter Zeit- oder ID-Standard im Projekt.

## Datenschutz und Sicherheit

Gilt ergänzend zu `docs/SICHERHEIT.md`:

- Keine Klartext-Passwörter, keine Klartext-Session-Tokens, keine Klartext-CSRF-Tokens in der Datenbank.
- Keine vollständigen User-Agent-Strings oder IP-Adressen in `sessions`/`login_attempts`.
- Keine Gesundheitsdaten in diesen Tabellen.
- Keine Tokens oder Passwörter in technischen Logs.

## Audit-Anforderungen

Authentifizierungs-relevante Ereignisse (erfolgreiche/fehlgeschlagene Anmeldung, Sitzungserstellung, Widerruf) sind bereits über die Struktur von `login_attempts` und `sessions` selbst nachvollziehbar (Zeitpunkt, Erfolg/Misserfolg, Widerrufszeitpunkt) und benötigen keine zusätzliche Audit-Log-Integration in HC-03 selbst.

Das umfassendere fachliche Audit-Logging für Datenänderungen (zum Beispiel an Stammdaten, siehe `docs/specs/Stammdaten.md`, Abschnitt „Audit-Anforderungen") bleibt ein eigenständiges, cross-cutting Vorhaben: Es benötigt eine `userId`, die erst mit `users` (HC-03.2) sinnvoll referenzierbar wird, ist aber keine eigene HC-03-Teilaufgabe mehr (siehe „Hinweis zur Abgrenzung von HC-03" in `docs/ROADMAP.md`).

## Akzeptanzkriterien

Diese Spezifikation gilt als vollständig, wenn Grundsatzstrategie (ADR-007) entschieden und dokumentiert ist. Die **spätere Implementierung** gilt schrittweise als abgeschlossen, wenn:

- ~~HC-03.2: `users`, `sessions`, `login_attempts` strukturiert gespeichert, migriert und automatisiert getestet werden können.~~ **Erfüllt (HC-03.2):** Schema, Migration `0002_peaceful_bushwacker.sql`, 43 Integrationstests, siehe `docs/fortschritt/HC-03.2.md`.
- ~~HC-03.3: Ersteinrichtung, Passwort-Hashing (Argon2id) und Passwort-Wiederherstellung über CLI funktionieren.~~ **Erfüllt (HC-03.3):** `npm run auth:setup`/`npm run auth:reset-password`, Argon2id über `backend/src/modules/auth/domain/passwordHash.ts`, 93 neue Tests, siehe `docs/fortschritt/HC-03.3.md`.
- ~~HC-03.4: Login, Logout und Sitzungsprüfung durchsetzen, dass unangemeldete Benutzer keinen Zugriff auf Gesundheitsdaten erhalten.~~ **Erfüllt (HC-03.4):** `POST /api/auth/login`/`logout`/`logout-all`, `GET /api/auth/session`, `backend/src/middleware/sessionCheckMiddleware.ts`, 85 neue Tests, siehe `docs/fortschritt/HC-03.4.md`.
- ~~HC-03.5: CSRF-Schutz, Rate Limiting und Sicherheitsheader greifen.~~ **Erfüllt (HC-03.5):** `csrfCheckMiddleware`/`originCheckMiddleware`/`securityHeadersMiddleware`, Rate Limiting in `loginService.ts`, 90 neue/erweiterte Tests, siehe `docs/fortschritt/HC-03.5.md`. Phase HC-03 damit vollständig abgeschlossen.

## Offene Fragen

1. ~~Konkrete Rate-Limit-Schwellwerte und Sperrdauer~~ **Beantwortet (HC-03.5):** 5 fehlgeschlagene Versuche/15 Min. je Konto, 20 Versuche/15 Min. je Quelle, kein dauerhaftes Lockout (rein zeitbasiert), konfigurierbar über `HEALTHCHRON_RATE_LIMIT_*`, siehe `backend/src/modules/auth/domain/rateLimit.ts`.
2. ~~Konkrete Argon2id-Parameter (Speicher-/Zeitkosten, Parallelität)~~ **Beantwortet (HC-03.3):** m=19456 KiB, t=2, p=1 (OWASP-Mindestempfehlung), siehe `backend/src/modules/auth/domain/passwordHash.ts` und ADR-007.
3. ~~`SameSite=Strict` vs. `SameSite=Lax` für das Session-Cookie — vorläufig `Strict` (ADR-007), endgültig zu bestätigen in HC-03.4, falls sich ein Cross-Site-Bedarf zeigt (zum Beispiel künftige ChronSuite-Verlinkung).~~ **Beantwortet (HC-03.4):** `SameSite=Strict` bestätigt, kein erkannter Cross-Site-Bedarf, siehe `backend/src/modules/auth/domain/cookies.ts`.
4. ~~Ob `auth_settings` als eigene Tabelle benötigt wird~~ **Beantwortet (HC-03.2):** nein. Kein konkreter Bedarf erkennbar, den `users`/`sessions`/`login_attempts` nicht bereits abdecken; wird bei tatsächlichem Bedarf (z. B. konfigurierbare Rate-Limit-Schwellwerte) per neuer Migration nachgerüstet statt jetzt auf Vorrat angelegt.
5. ~~Konkrete Aufbewahrungsdauer und Bereinigungsjob für `login_attempts` und widerrufene `sessions`~~ **Beantwortet (HC-03.5):** 30 Tage Default (`HEALTHCHRON_CLEANUP_RETENTION_DAYS`), Bereinigung über `npm run auth:cleanup` (kein eingebauter Scheduler, Betreiber richtet periodischen Aufruf selbst ein), siehe `backend/src/modules/auth/cli/cleanupCli.ts`.

## Nicht Bestandteil dieses Schritts

- ~~Datenbankschema, Migration (folgt in HC-03.2)~~ **erledigt (HC-03.2)**
- ~~Login-API, Logout-Endpunkt, Authentifizierungs-Middleware (folgt in HC-03.4)~~ **erledigt (HC-03.4)**
- ~~CSRF-Implementierung, Rate Limiting, Sicherheitsheader-Code (folgt in HC-03.5)~~ **erledigt (HC-03.5)**
- ~~Passwort-Hash-Erzeugung, Argon2id-Abhängigkeit, CLI-Setup (folgt in HC-03.3)~~ **erledigt (HC-03.3)**
- ~~Session-Cookies im Code (folgt in HC-03.4)~~ **erledigt (HC-03.4)** — Login-Seite (Weboberfläche) weiterhin nicht Teil eines abgeschlossenen Schritts.
- Rollen, Berechtigungen, Gruppen, Mehrmandantenstrukturen, Passwort-Historie, API-Tokens, OAuth-Clients, externe Provider, Recovery-Codes, MFA
- Stammdaten-API, Paperless-Anbindung (unverändert HC-04/HC-08)
