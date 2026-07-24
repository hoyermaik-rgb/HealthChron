# HealthChron — Architektur

> Stand nach HC-01 (technisches Fundament): Das in ADR-006 (`docs/ENTSCHEIDUNGEN.md`) entschiedene Zielbild ist als Grundgerüst umgesetzt — Monorepo mit `backend/`, `frontend/`, `shared/`, lauffähige API (`/api/health`, `/api/version`, `/api/config`), migrierte SQLite-Datenbank mit zwei technischen Tabellen (`settings`, `audit_log`), minimales React-Frontend, Docker-Setup. Es existiert weiterhin **keine medizinische Fachlogik** — siehe `docs/fortschritt/HC-01.md`.

## Node.js-Version

Verbindlich: Node.js **v24 (LTS „Krypton")**, siehe `engines.node` in `package.json` und `README.md`. Kompatibel mit `better-sqlite3`, Drizzle, Vite, Vitest und Playwright (siehe `docs/fortschritt/HC-01.md`, Abschnitt „Node.js- und Paketgrundlage").

## Projektstruktur (Monorepo, seit HC-01)

```text
healthchron/
├── backend/    Express-API, Drizzle-Schema/Migrationen, Konfiguration, Logging
├── frontend/   React-Statusseite (Vite)
├── shared/     gemeinsame API-Vertragstypen (HealthResponse, VersionResponse, PublicConfigResponse)
├── tests/e2e/  Playwright-E2E-Tests
├── data/       SQLite-Datenbankdatei (nicht committed, siehe .gitignore)
└── docs/       Dokumentation (dieses Verzeichnis)
```

npm-Workspaces (`shared`, `backend`, `frontend`); Details und Begründung für Abweichungen von der ursprünglich vorgeschlagenen Struktur: `docs/fortschritt/HC-01.md`.

## Logische Architektur (nach ADR-006)

```text
Browser / React
       |
       | HTTPS / interne API
       v
Node.js-Backend
       |
       +-- Authentifizierung und Autorisierung
       +-- HealthChron-Fachdienste
       +-- Paperless-API-Integration
       +-- Drizzle ORM
               |
               v
         better-sqlite3
               |
               v
         healthchron.db
```

- Die Datenbank ist ausschließlich serverseitig erreichbar; der Browser bzw. React-Code hat keinen direkten Zugriff auf `healthchron.db`.
- Paperless-Zugangsdaten bleiben ausschließlich im Backend (siehe ADR-005).
- Paperless-Dokumente werden nicht in HealthChron dupliziert (siehe ADR-003); die HealthChron-Datenbank speichert lediglich Verknüpfungen und strukturierte Fachdaten.
- Die Frontend-/Backend-Trennung wird auch im Einzelnutzerbetrieb eingehalten.
- Es wird zunächst **kein** Microservice-System aufgebaut — Backend bleibt ein zusammenhängender Node.js-Dienst.

## Komponenten (Zielbild, Docker-Ebene)

```text
Docker
├── healthchron-app
│   ├── Weboberfläche
│   ├── API
│   ├── Authentifizierung
│   ├── Geschäftslogik
│   └── Exporte
│
├── healthchron-db
│   └── strukturierte Gesundheitsdaten
│
├── paperless-ngx
│   ├── Dokumente
│   ├── OCR
│   ├── Volltextsuche
│   └── Dokumentmetadaten
│
└── backup
    ├── Datenbank-Backups
    ├── Konfiguration
    └── Paperless-Sicherung
```

## Datenbank (entschieden, ADR-001 + ADR-006)

- SQLite als einzige produktive Datenbank, Zugriff über `better-sqlite3` und Drizzle ORM, Migrationen über Drizzle Kit.
- PostgreSQL wäre vorzuziehen, sobald mehrere Benutzer, gleichzeitige Schreibzugriffe oder eine verteilte Erweiterung absehbar sind — aktuell nicht der Fall.
- Verbindliche Datenbankregeln (zentrale Zugriffsschicht, Migrationen, Transaktionen, Pragmas, Zeit-/Zahlenwerte): siehe `ENTSCHEIDUNGEN.md` ADR-006.

## Frontend (entschieden, ADR-006)

- React, TypeScript
- responsive Weboberfläche
- PWA-Fähigkeit erst nach stabiler Webversion (ADR-009)

## Backend (entschieden, ADR-006)

- Node.js, TypeScript
- klar getrennte API-Schicht, keine direkte DB-Erreichbarkeit vom Frontend
- Drizzle ORM + `better-sqlite3` für den Datenzugriff, Drizzle Kit für Migrationen
- zentrale Validierung
- strukturierte Fehlerbehandlung (keine ungefilterten Datenbankfehler ans Frontend, siehe `SICHERHEIT.md`)
- Audit-Logging

## Paperless-ngx-Anbindung

- Verbindung ausschließlich über die offizielle Paperless-ngx-API.
- Zugangsdaten niemals im Quellcode oder in Git, ausschließlich über Umgebungsvariablen oder Secret-Dateien.
- HealthChron speichert nur: Paperless-Dokument-ID, optionale lokale Metadaten, Zuordnung zum HealthChron-Datensatz. Keine Dokument-Duplizierung.

## Stammdatenmodul (HC-02)

```text
Stammdatenmodul
├── Ärzte
├── Einrichtungen
├── Fachrichtungen
├── Adressen
└── Arzt-Einrichtungs-Zuordnungen
```

- Stammdaten werden zentral serverseitig verwaltet, wie alle übrigen produktiven Daten (siehe „Datenbank" und ADR-006, „Zentrale Zugriffsschicht"). Kein direkter Zugriff aus React/Browser.
- Spätere Module (Arztbesuche, Medikamente) referenzieren Stammdaten ausschließlich über stabile IDs (UUIDv7, ADR-010), nie über Namen oder andere veränderliche Felder.
- Historische Arztbesuche dürfen durch spätere Stammdatenänderungen (zum Beispiel eine neue Adresse einer Einrichtung) nicht verfälscht werden. Für historische Daten werden dafür später Snapshot- oder Versionierungsregeln benötigt — offene Frage, siehe `docs/specs/Stammdaten.md` und `docs/RISIKEN.md`.
- Keine medizinische Geschäftslogik im Frontend; das Stammdatenmodul liefert später (HC-04) ausschließlich Daten und Validierungsergebnisse über die API.

**Stand seit HC-02.2:** Datenbankschema, Fremdschlüssel, Constraints und Indizes sind implementiert und migriert (`backend/src/database/schema/`, Migration `0001_amused_wild_pack.sql`).

**Stand seit HC-02.4:** Zentrale Datenzugriffsschicht implementiert unter `backend/src/modules/masterData/`:

```text
masterData/
├── domain/          Domain-Verträge (Address, Doctor, MedicalFacility, Specialty,
│                     DoctorSpecialty, DoctorFacilityAssignment), Pagination,
│                     Fehlerklassen, zentrale Feldvalidierung
└── repositories/     AddressRepository, SpecialtyRepository, DoctorRepository,
                       FacilityRepository, DoctorSpecialtyRepository,
                       DoctorFacilityRepository, gemeinsame Zeile-zu-Domain-Mapper
```

Bewusst keine generische `BaseRepository`-Basisklasse (siehe `docs/fortschritt/HC-02.4.md`, Abschnitt „Architekturentscheidungen"): jedes Repository bildet seine eigene fachliche Archivierungs-/Historisierungslogik ab. Fehler werden ausschließlich als kontrollierte `RepositoryError`-Unterklassen (`NotFoundError`, `ValidationError`, `ConflictError`, `ReferenceInUseError`, `InvalidStateError`, `DatabaseFailureError`) nach außen gegeben, nie als rohe SQLite-Fehler. Mehrschrittoperationen (`FacilityRepository.createWithAddress`/`replaceAddress`, `DoctorRepository.archive`/`restore`, `setPrimary` in beiden Zuordnungs-Repositories) laufen über den bestehenden `withTransaction`-Helfer (HC-01, ADR-006).

Noch keine API, keine React-Komponenten, keine Paperless-Anbindung — das ist HC-04 (API/UI) vorbehalten.

Fachliche Details, Datenmodell-Entwurf und offene Fragen: `docs/specs/Stammdaten.md`. Implementierungsdetails: `docs/fortschritt/HC-02-Schema.md` (Schema/Migration) und `docs/fortschritt/HC-02.4.md` (Datenzugriffsschicht).

## Authentifizierung (HC-03)

Grundsatzstrategie mit ADR-007 entschieden (`docs/ENTSCHEIDUNGEN.md`): serverseitige Sessions (kein JWT im Browser-Speicher), Argon2id für Passwort-Hashes, sitzungsgebundenes CSRF-Token, CLI-basierte Ersteinrichtung und Passwort-Wiederherstellung, keine öffentliche Registrierung. Fachliche Details: `docs/specs/Authentifizierung.md`.

Eine optionale, aktuell ungenutzte `external_identity_id`-Spalte an `users` bereitet eine spätere zentrale ChronSuite-Identität vor, ohne aktuelle Abhängigkeit zu einem ChronCore-System (kein Fremdschlüssel, keine Netzwerkverbindung, kein Login über dieses Feld).

**Stand seit HC-03.2:** Datenbankschema und Migration implementiert (`backend/src/database/schema/{users,sessions,loginAttempts}.ts`, Migration `0002_peaceful_bushwacker.sql`): `users`, `sessions`, `login_attempts`. `sessions.user_id` referenziert `users.id` mit `ON DELETE RESTRICT` (Benutzer werden deaktiviert, nicht gelöscht). Details: `docs/fortschritt/HC-03.2.md`.

**Stand seit HC-03.3:** Setup- und Passwortverwaltung implementiert unter `backend/src/modules/auth/` (Domain: `passwordHash.ts` [Argon2id], `passwordPolicy.ts`, `user.ts`, `errors.ts`; Repository: `userRepository.ts`; Orchestrierung: `authService.ts`; CLI: `cli/setupCli.ts`, `cli/resetPasswordCli.ts`). Zwei neue CLI-Befehle (`npm run auth:setup`, `npm run auth:reset-password`), keine Weboberfläche, keine HTTP-Route. Weiterhin keine Login-API, keine Sitzungsprüfung, keine CSRF-Implementierung, kein Rate Limiting — das folgt erst in HC-03.4/.5. Details: `docs/fortschritt/HC-03.3.md`.

**Stand seit HC-03.4:** Login, Logout und Sitzungsprüfung implementiert, weiterhin unter `backend/src/modules/auth/` (Domain: `session.ts`, `loginAttempt.ts`, `sessionToken.ts`, `csrfToken.ts`, `cookies.ts`, `sessionExpiry.ts`; Repository: `sessionRepository.ts`, `loginAttemptRepository.ts`, `sessionMappers.ts`; Orchestrierung: `loginService.ts`, `logoutService.ts`), plus `backend/src/middleware/sessionCheckMiddleware.ts` und `backend/src/api/auth.ts` (neuer Router, gleiches Factory-Muster wie `health.ts`/`version.ts`/`config.ts`, registriert in `app.ts`). Neue API-Fläche: `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/logout-all` („Logout auf allen Geräten"), `GET /api/auth/session`. `AppDependencies` (`app.ts`) hat seither zusätzlich ein `db`-Feld (`server.ts` reicht den bereits vorhandenen `db`-Handle durch), `app.ts` verwendet seither `express.json()` für den ersten POST-Endpunkt mit Body. Neue Umgebungsvariablen `HEALTHCHRON_SESSION_IDLE_MINUTES`/`HEALTHCHRON_SESSION_ABSOLUTE_HOURS` (`config/index.ts`). Neue Shared Contracts `LoginRequest`/`LoginResponse`/`SessionResponse` (`shared/src/contracts/auth.ts`). Session-Cookie `healthchron_session`: `HttpOnly`, `Secure` in Produktion, `SameSite=Strict` (bestätigt die vormals offene Frage 3 aus `docs/specs/Authentifizierung.md`), manuelles Cookie-Parsing ohne neue Abhängigkeit. Weiterhin keine CSRF-Prüfung (Token wird erzeugt, aber nicht verifiziert), kein Rate Limiting, keine Sicherheitsheader — das folgt erst in HC-03.5. Details: `docs/fortschritt/HC-03.4.md`.

**Stand seit HC-03.5:** CSRF-Prüfung, Rate Limiting und Sicherheitsheader implementiert — HC-03 (Authentifizierung und Sicherheit) damit vollständig abgeschlossen. Neu: `backend/src/modules/auth/domain/{csrfVerification,originCheck,rateLimit}.ts`, `backend/src/middleware/{csrfCheckMiddleware,originCheckMiddleware,securityHeadersMiddleware}.ts`, `backend/src/modules/auth/cli/cleanupCli.ts` (`npm run auth:cleanup`). `api/auth.ts` hängt `csrfCheckMiddleware` vor `logout`/`logout-all` und `originCheckMiddleware` vor `login`. `app.ts` setzt `trust proxy` (`config/index.ts#trustProxy`, Default `false`, `"true"` explizit abgelehnt) und hängt `securityHeadersMiddleware` global vor allen Routern ein (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Cross-Origin-Opener/Resource-Policy`, `Permissions-Policy`, `Content-Security-Policy`, `Strict-Transport-Security` nur in Produktion, `Cache-Control: no-store` auf `/api/auth/*`). Session-Cookie erhält in Produktion das `__Host-`-Präfix (`getSessionCookieName`, `cookies.ts`). Rate Limiting (5 Fehlversuche/15 Min. je Konto, 20 Versuche/15 Min. je Quelle) in `loginService.ts` integriert, konfigurierbar über `HEALTHCHRON_RATE_LIMIT_*`. `authService.resetPassword` widerruft seither alle Sitzungen des betroffenen Benutzers. Keine neue Migration. Details: `docs/fortschritt/HC-03.5.md`.

## Datenmodell

### Bereits angelegt (HC-01, rein technisch)

- `settings` — technische Anwendungseinstellungen (key/value, kein Gesundheitsbezug).
- `audit_log` — technische Grundlage für Audit-Logging, fachliches Konzept folgt später.

Eine separate `schema_migrations`-Tabelle wurde bewusst **nicht** angelegt: Drizzle führt bereits eine eigene Migrationshistorie (`__drizzle_migrations`), eine zweite parallele Versionsverwaltung wäre eine widersprüchliche Doppelung (siehe `docs/fortschritt/HC-01.md`, Abschnitt „Migrationsstrategie").

### Bereits angelegt (HC-02.2, fachliche Stammdaten)

- `doctors` — Ärzte, ohne `specialty_id`-Spalte (Fachrichtungen laufen über `doctor_specialties`).
- `medical_facilities` — medizinische Einrichtungen, `facility_type` als kontrollierte Werteliste (`CHECK`), `address_id` als Fremdschlüssel auf `addresses`.
- `specialties` — normalisierte Fachrichtungen, `normalized_name` eindeutig.
- `addresses` — eigenständige Adressen.
- `doctor_specialties` — many-to-many Arzt/Fachrichtung, höchstens eine primäre Fachrichtung je Arzt (partieller Unique-Index).
- `doctor_facility_assignments` — zeitlich gültigkeitsbasierte Arzt/Einrichtungs-Zuordnung, höchstens eine aktive primäre Zuordnung je Arzt (partieller Unique-Index).

Details zu Feldern, Constraints, Indizes und Testergebnissen: `docs/fortschritt/HC-02-Schema.md`. Noch keine Geschäftslogik, keine API, keine Arztbesuche/Medikamente.

### Bereits angelegt (HC-03.2, Authentifizierung)

- `users` — lokale Benutzerkonten, `username_normalized` eindeutig, `external_identity_id` optional eindeutig (ChronSuite-Vorbereitung).
- `sessions` — serverseitige Sitzungen, `user_id` als Fremdschlüssel auf `users.id` (`ON DELETE RESTRICT`), `session_token_hash` eindeutig, Idle-/Absolut-Ablaufzeitpunkte.
- `login_attempts` — datensparsame Grundlage für späteres Rate Limiting, keine Klartext-Benutzernamen oder IP-Adressen.

Details: `docs/fortschritt/HC-03.2.md`. Seit HC-03.3 Argon2id-Passwort-Hashing, seit HC-03.4 Login-, Session- und CSRF-Token-Erzeugung implementiert (siehe „Authentifizierung (HC-03)" oben), CSRF-Prüfung und Rate Limiting folgen erst in HC-03.5.

### Vorgeschlagen für spätere Phasen (noch nicht angelegt)

```text
appointments
appointment_documents
appointment_trips
medical_costs
medications
medication_versions
medication_schedules
diagnoses
appointment_diagnoses
health_events
paperless_documents_cache
tax_rates
backup_history
```

`doctors` und `medical_facilities` sind seit HC-02.2 angelegt (siehe oben, „Bereits angelegt (HC-02.2, fachliche Stammdaten)"), `users` seit HC-03.2 (siehe „Bereits angelegt (HC-03.2, Authentifizierung)") und deshalb aus dieser Liste der noch nicht angelegten Tabellen entfernt. Diese grobe Liste bleibt als Übersicht für die noch nicht spezifizierten übrigen Bereiche bestehen.

Wichtige Beziehungen:

- Ein Arzt kann mehreren Einrichtungen zugeordnet sein.
- Ein Arztbesuch gehört zu einem Arzt oder einer Einrichtung.
- Ein Arztbesuch kann mehrere Dokumente besitzen; ein Dokument kann mit mehreren Datensätzen verknüpft sein.
- Ein Arztbesuch kann Kostenpositionen und eine Fahrt besitzen.
- Ein Medikament besitzt mehrere Versionen (Historisierung).
- Eine Diagnose kann mehreren Arztbesuchen zugeordnet sein.

## Löschregeln

- Medizinische Kerndaten werden grundsätzlich archiviert statt sofort gelöscht.
- Hard Delete nur für eindeutig fehlerhafte oder leere Datensätze.
- Löschvorgänge werden protokolliert.
- Paperless-Originaldokumente werden durch HealthChron nicht automatisch gelöscht.

Details und Rationale: `docs/PROJEKT.md` Abschnitte 7 und 8.
