# HealthChron — Teststrategie

Übernommen aus `docs/PROJEKT.md` Abschnitte 12 und 15.

## Verbindliche Prüfungen nach jeder Implementierung

Soweit technisch vorhanden, mindestens:

```bash
npm run lint
npm test
npm run build
git diff --check
git status --short
```

Zusätzlich je nach Änderung:

- Datenbankmigration in leerer Datenbank testen
- Migration gegen bestehende Testdatenbank testen
- API-Tests
- UI-Komponententests
- E2E-Test
- Docker-Build
- Backup-/Restore-Test
- Sicherheitsprüfung

Fehlgeschlagene Prüfungen dürfen nicht verschwiegen werden.

## Konkrete Skript-Entsprechung (seit HC-01)

| Generischer Begriff       | Tatsächliches Skript                                                       |
| ------------------------- | -------------------------------------------------------------------------- |
| `npm run lint`            | `npm run lint` (ESLint über das gesamte Repo)                              |
| `npm test`                | `npm test` (Unit + Integration, Backend + Frontend)                        |
| Nur Unit-Tests            | `npm run test:unit`                                                        |
| Nur Integrationstests     | `npm run test:integration` (nur Backend, DB/API)                           |
| E2E-Test                  | `npm run test:e2e` (Playwright, baut + migriert eine eigene Testdatenbank) |
| `npm run build`           | `npm run build` (Backend + Frontend)                                       |
| Formatprüfung             | `npm run format:check`                                                     |
| Datenbankmigration testen | `npm run db:migrate`, `npm run db:check`                                   |
| Docker-Build              | `docker compose build`                                                     |

## Definition of Done

Eine Aufgabe gilt nur dann als abgeschlossen, wenn:

- die Funktion umgesetzt ist
- die Anforderungen erfüllt sind
- Tests vorhanden und erfolgreich sind
- Lint erfolgreich ist
- Build erfolgreich ist
- Migrationen geprüft wurden
- Sicherheitsauswirkungen bewertet wurden
- Dokumentation aktualisiert wurde
- offene Restrisiken dokumentiert wurden
- keine unbeabsichtigten Dateien verändert wurden
- der Fortschrittsbericht erstellt wurde

Eine bloße Implementierung ohne Tests und Dokumentation gilt nicht als abgeschlossen.

## Tests: HC-02 — Medizinische Stammdaten

Grundlage: `docs/specs/Stammdaten.md`. Schema- und Constraint-Ebene seit HC-02.2 implementiert und automatisiert getestet: `backend/tests/integration/masterData.test.ts` (36 Integrationstests, da Constraints/Fremdschlüssel eine echte SQLite-Verbindung erfordern).

Datenzugriffsschicht seit HC-02.4 implementiert und automatisiert getestet:

- `backend/tests/unit/masterData/` — reine Domain-Logik ohne Datenbank: Feldvalidierung, Pagination, Fachrichtungsnormalisierung, Anzeigenamen-Ableitung, Fehlerabbildung, `isAssignmentActive` (76 Unit-Tests).
- `backend/tests/integration/masterData/` — ein Testfile je Repository plus ein Sicherheits-/Architekturtest, gegen eine echte, migrierte SQLite-Testdatenbank (97 Integrationstests): CRUD/Filter/Sortierung/Pagination, Archivierung/Wiederherstellung, transaktionale Mehrschrittoperationen inklusive Rollback-Test, Primärkennzeichnung, referenzielle Integrität, Sicherheits-/Architekturprüfungen.

API-/UI-Tests folgen erst mit HC-04, hier weiterhin nur geplant. Details: `docs/fortschritt/HC-02.4.md`.

## Tests: HC-03.2 — Benutzer- und Sitzungsschema

Grundlage: `docs/specs/Authentifizierung.md`, ADR-007. Schema- und Constraint-Ebene implementiert und automatisiert getestet: `backend/tests/integration/authSchema.test.ts` (43 Integrationstests gegen eine echte, migrierte SQLite-Testdatenbank): Migration (inkl. Idempotenz und Drizzle-Migrationshistorie), UUIDv7-Primärschlüssel, `users`-Constraints (Eindeutigkeit, Länge, Boolean-CHECKs, optionale Felder), `sessions`-Constraints (zeitliche Reihenfolge, Fremdschlüssel, Eindeutigkeit), `login_attempts`-Constraints, referenzielle Integrität (`ON DELETE RESTRICT`), sowie Sicherheitsprüfungen (nur synthetische Testwerte, keine Klartext-/IP-/Gesundheitsdaten-Spalten).

Login-, Session- und CSRF-Logik sowie zugehörige API-/Middleware-Tests folgen erst mit HC-03.4/.5, hier weiterhin nur geplant (siehe `docs/specs/Authentifizierung.md`, „Akzeptanzkriterien"). Details: `docs/fortschritt/HC-03.2.md`.

## Tests: HC-03.3 — Setup- und Passwortverwaltung

Grundlage: `docs/specs/Authentifizierung.md`, ADR-007. 93 neue automatisierte Tests (33 Unit + 60 Integration):

- **Unit** (`backend/tests/unit/auth/`): Passwortregeln (Länge, Unicode, keine Kürzung/Normalisierung), Argon2id-Hashing (PHC-String-Format, zufälliges Salt, korrekte/falsche Passwörter, kontrollierter Umgang mit beschädigten Hashes, Rehash-Erkennung), Anmeldename-Normalisierung/-Validierung, Fehler-Mapping (`mapDatabaseError`).
- **Integration** (`backend/tests/integration/auth/`):
  - `userRepository.test.ts`: Ersteinrichtung, Ablehnung eines zweiten initialen Benutzers (inkl. Zeilenzahl-Prüfung), Passwort-Reset, `NotFoundError` für unbekannte Benutzer, keine Passwort-Hashes in Fehlermeldungen.
  - `authService.test.ts`: End-to-End mit echtem Argon2id-Hashing gegen eine echte Testdatenbank — Hash ist kein Klartext, alte Passwörter verifizieren nach Reset nicht mehr, ungültige Eingaben hinterlassen keinen Datensatz.
  - `cli.test.ts`: spawnt die tatsächlichen CLI-Skripte (nichtinteraktiver Umgebungsvariablen-Modus) als eigenständige Prozesse, prüft Exit-Codes und dass Klartextpasswörter/Hashes nie in stdout/stderr erscheinen.
  - `security.test.ts`: keine neuen HTTP-Routen/Middleware, Auth-Datenzugriff bleibt in `modules/auth/`, kein `argon2`-Import außerhalb des Moduls, kein Zugriff des Frontends auf Backend/Auth, keine Cookie-/CSRF-/Session-Implementierung.

Der interaktive Passwort-Prompt (`promptSecret.ts`, Raw-Mode-Terminaleingabe) erfordert ein echtes TTY und wird manuell statt automatisiert geprüft (siehe `docs/fortschritt/HC-03.3.md`, „Tests").

Login- und Session-Logik sowie zugehörige API-/Middleware-Tests sind seit HC-03.4 umgesetzt (siehe unten); CSRF-Prüfung, Rate Limiting und Sicherheitsheader sind seit HC-03.5 ebenfalls umgesetzt (siehe unten) — Phase HC-03 ist damit vollständig getestet.

## Tests: HC-03.4 — Login, Logout und Sitzungsprüfung

Grundlage: `docs/specs/Authentifizierung.md`, ADR-007. 86 neue automatisierte Tests (40 Unit + 39 Integration + 7 ergänzt in einer bestehenden Testdatei):

- **Unit** (`backend/tests/unit/auth/`): `sessionExpiry.test.ts` (8, Datumsarithmetik `addMinutesIso`/`addHoursIso`, `capIdleExpiry`-Grenzfälle), `sessionToken.test.ts` (7, Erzeugung/Hashing des Session-Tokens), `csrfToken.test.ts` (7, Erzeugung/Hashing des CSRF-Tokens), `cookies.test.ts` (13, Cookie-Attribute je nach `nodeEnv`, `readSessionCookie`-Parsing inkl. defensiver Fälle bei fehlerhaften Headern), `session.test.ts` (5, `isSessionValid`-Wahrheitstabelle: widerrufen, abgelaufen, inaktiver Benutzer, gültige Kombination).
- **Integration** (`backend/tests/integration/auth/`):
  - `sessionRepository.test.ts` (10): `create`/`findValidByTokenHash`/`touch`/`revoke`/`revokeAllForUser` gegen eine echte, migrierte SQLite-Testdatenbank, inklusive „eine ungültige Sitzung sieht für den Aufrufer identisch aus wie eine nicht existente".
  - `loginAttemptRepository.test.ts` (2): append-only `record`.
  - `loginService.test.ts` (10): End-to-End mit echtem Argon2id-Hashing — erfolgreicher Login, unbekannter Anmeldename, falsches Passwort und deaktiviertes Konto liefern identisch `InvalidCredentialsError`, jeder Versuch wird protokolliert, transparentes Rehashing, `last_login_at` wird gesetzt, Idle-Ablauf bleibt gegen den absoluten Ablauf gedeckelt (Regressionstest aus dem Sicherheitsreview, siehe `docs/fortschritt/HC-03.4.md`).
  - `logoutService.test.ts` (3): `logout`/`logoutAll`, Idempotenz bei wiederholtem Aufruf.
  - `sessionCheckMiddleware.test.ts` (6): fehlendes Cookie, ungültiges/abgelaufenes/widerrufenes Token, Sitzung eines inzwischen deaktivierten Benutzers, gültige Sitzung inklusive Idle-Verlängerung.
  - `authApi.test.ts` (8): End-to-End-HTTP-Requests gegen die echte Express-App — Login-Erfolg (Cookie + Body), Login-Fehlschlag, Logout, Logout-all, Sitzungsabfrage jeweils mit und ohne gültiges Cookie.
- **Ergänzt in bestehender Datei** (`backend/tests/integration/auth/userRepository.test.ts`, +7 Tests): `getCredentialsByUsernameNormalized`, `updatePasswordHash` (inklusive „`password_changed_at` bleibt beim Rehashing unverändert"), `recordSuccessfulLogin` (inklusive „`last_login_at` wird gesetzt").

Drei vorbestehende Testdateien wurden an die HC-03.4-Ära-Grenze angepasst (keine Regression, siehe `docs/fortschritt/HC-03.4.md`, „Tests"): `backend/tests/integration/masterData/security.test.ts` (erwartete `backend/src/api`-Dateiliste um `auth.ts` ergänzt), `backend/tests/unit/config.test.ts` (neue Konfigurationsfelder + 6 neue Tests für `HEALTHCHRON_SESSION_IDLE_MINUTES`/`HEALTHCHRON_SESSION_ABSOLUTE_HOURS`), `backend/tests/integration/auth/security.test.ts` (Modulgrenzprüfung erlaubt jetzt `middleware/sessionCheckMiddleware.ts` und `api/auth.ts` als legitime Importeure von `modules/auth`-Repositories, weiterhin keine CSRF-Prüfung/Rate-Limiting-Logik im Code, Tokens ausschließlich als Hashes gespeichert, kein Passwort in Logs).

## Tests: HC-03.5 — CSRF, Rate Limiting und Sicherheitsheader

Grundlage: `docs/specs/Authentifizierung.md`, ADR-007. 96 neue/erweiterte automatisierte Tests (440 → 536 Backend-Tests gesamt, final durch den Chief Architect bestätigt):

- **Unit** (`backend/tests/unit/auth/`, neue Dateien): `rateLimit.test.ts` (8, `isRateLimited`-Wahrheitstabelle für Konto-/Quell-Schwellwerte einzeln und kombiniert, `computeRetryAfterSeconds`), `csrfVerification.test.ts` (5, korrektes/falsches/leeres Token, zeitkonstanter Vergleich, unterschiedliche Längen), `originCheck.test.ts` (8, `Origin` vorhanden/abweichend, `Referer`-Fallback, beide fehlend, ungültige URLs), `inFlightAttempts.test.ts` (4, Reserve/Release/Get, unabhängige Schlüssel, kein negativer Zählerstand — Nacharbeit zu Risiko 39).
- **Erweitert:** `cookies.test.ts` (`__Host-`-Präfix nur in Produktion, `getSessionCookieName`/`readSessionCookie` mit neuem `nodeEnv`-Parameter), `config.test.ts` (Rate-Limit-Schwellwerte, `HEALTHCHRON_TRUST_PROXY`-Validierung inkl. Ablehnung von `"true"`, Presets, Adress-/CIDR-Listen).
- **Integration** (`backend/tests/integration/auth/`, neue Datei): `cleanupCli.test.ts` (5, spawnt die CLI als eigenständigen Prozess — löscht alte `login_attempts`/abgelaufene-widerrufene `sessions`, respektiert `HEALTHCHRON_CLEANUP_RETENTION_DAYS`, migriert selbst nicht, keine Geheimnisse in stdout/stderr).
- **Erweitert:** `loginAttemptRepository.test.ts` (`countRecentFailures`/`countRecentAttempts`/`deleteOlderThan`), `sessionRepository.test.ts` (`getCsrfTokenHash`, `deleteRevokedOrExpiredBefore`), `loginService.test.ts` (Rate-Limiting greift bei Überschreitung beider Schwellwerte, rate-limitierter Versuch wird protokolliert, Rate-Limit-Prüfung läuft vor Argon2id, plus 2 neue Regressionstests gegen Risiko 39: je 8 echt gleichzeitige `login()`-Aufrufe per `Promise.all` gegen Konto- bzw. Quell-Schwellwert, deterministisch geprüft), `authApi.test.ts` (umfangreich erweitert: CSRF-Header-Pflicht für `logout`/`logout-all`, Origin-/Referer-Prüfung für `login`, 429 mit `Retry-After` und byte-identischem Body zu 401, Sicherheitsheader auf allen Antworten, `Cache-Control: no-store` auf `/api/auth/*`, `__Host-`-Cookie-Verhalten), `security.test.ts` (keine Klartext-CSRF-Verifikation-Bypässe, Modulgrenzprüfung erweitert), `authService.test.ts` (`resetPassword` widerruft alle Sitzungen des Benutzers).

Details/exakte Testaufteilung siehe `docs/fortschritt/HC-03.5.md`.

Details: `docs/fortschritt/HC-03.4.md`.

### Validierung (seit HC-02.2 auf Schema-/Constraint-Ebene abgedeckt)

- Arzt mit gültigem Vor- und Nachnamen kann angelegt werden.
- Fehlender Pflichtname (`first_name`/`last_name`) wird abgelehnt.
- Optionaler Titel wird korrekt gespeichert oder weggelassen.
- Ein Arzt kann mehreren Fachrichtungen zugeordnet werden.
- Gültige und ungültige E-Mail-Adressen an Einrichtung/Zuordnung.
- Postleitzahl wird als Text behandelt (führende Nullen bleiben erhalten).
- Hausnummer mit Buchstaben (zum Beispiel „12b") wird akzeptiert.
- Offene (`valid_until = NULL`) und geschlossene Zuordnungszeiträume werden korrekt gespeichert und `valid_until >= valid_from` wird erzwungen.

### Beziehungen (seit HC-02.2 auf Schema-/Constraint-Ebene abgedeckt)

- Ein Arzt ist mehreren Einrichtungen zugeordnet.
- Eine Einrichtung ist mehreren Ärzten zugeordnet.
- Primäre Zuordnung (`is_primary`) ist eindeutig pro Arzt.
- Historische (beendete) Zuordnung bleibt nach Archivierung sichtbar.
- Archivierung bei bestehenden Beziehungen verhält sich wie spezifiziert (Sichtbarkeit in bestehenden Zuordnungen, keine Neuvergabe).
- Fremdschlüsselverhalten bei `doctor_specialties`/`doctor_facility_assignments` (referenzielle Integrität, `foreign_keys = ON`).

### Dubletten (weiterhin offen, Geschäftslogik folgt erst mit HC-02.4/HC-04)

- Exakte Dublette (identischer Name, identische Einrichtung) wird als Hinweis erkannt, nicht automatisch verhindert.
- Ähnliche Schreibweise wird erkannt (soweit die gewählte Normalisierung das leistet).
- Keine automatische Zusammenführung ohne Nutzerbestätigung.
- Ein späterer Merge läuft transaktional (Commit oder vollständiger Rollback).

### Sicherheit (weiterhin offen, betrifft erst API/Logging ab HC-02.4/HC-04)

- Keine Stammdaten (Namen, Adressen, Kontaktdaten) in technischen Logs.
- Keine internen Datenbankfehler im Frontend sichtbar.
- Ausschließlich parametrisierte beziehungsweise Drizzle-Abfragen, keine zusammengesetzten SQL-Strings.
- Archivierung ist auditierbar (sobald das fachliche Audit-Logging umgesetzt ist, siehe „Hinweis zur Abgrenzung von HC-03" in `docs/ROADMAP.md`).

## Fortschrittsbericht-Schema

Jeder Bericht unter `docs/fortschritt/HC-XX.md` folgt diesem Schema:

```markdown
# HC-XX.X – Titel

## Status

Abgeschlossen / Teilweise abgeschlossen / Blockiert

## Ziel

## Umgesetzte Änderungen

## Geänderte Dateien

## Datenbankänderungen

## Sicherheitsbewertung

## Tests und Verifikation

## Ergebnis

## Offene Punkte

## Restrisiken

## Commit-Status

Nicht committed / committed / gepusht
```

Details: `docs/PROJEKT.md` Abschnitte 12, 15 und 16.
