# HealthChron — Roadmap

Ursprünglich übernommen aus `docs/PROJEKT.md` Abschnitt 14. Jede Phase erhält bei Abschluss der jeweiligen Teilaufgaben einen Fortschrittsbericht unter `docs/fortschritt/HC-XX.md`.

> **Hinweis zur Nummerierung:** Mit HC-01 („Technisches Fundament") wurde eine neue Phase vor die ursprüngliche Roadmap aus `docs/PROJEKT.md` Abschnitt 14 eingeschoben. Alle dortigen Phasen sind hier deshalb um **eins nach hinten verschoben** (dort HC-01 → hier HC-02, dort HC-02 → hier HC-03, usw. bis dort HC-11 → hier HC-12). `docs/PROJEKT.md` selbst bleibt als historisches Originaldokument unverändert und verwendet weiterhin seine eigene Nummerierung.

> **Hinweis zur Abgrenzung von HC-02 (2026-07-22):** HC-02 war ursprünglich als breitere „Datenbankgrundlage" beschrieben und bündelte Ärzte/Einrichtungen, Arztbesuche, Fahrten/Kosten, Medikamente und Audit-Log in einer Phase. Nach der fachlichen Spezifikation (`docs/fortschritt/HC-02-Spezifikation.md`) ist HC-02 auf medizinische Stammdaten (Ärzte, Einrichtungen, Fachrichtungen, Adressen, Zuordnungen) begrenzt. Die Datenmodellierung von Arztbesuchen, Fahrten/Kosten und Medikamenten ist in die jeweils fachlich zuständigen späteren Phasen verschoben (HC-05.8, HC-06.8, HC-07.8), Audit-Logging bleibt bei HC-03.6. Keine Phasennummer wurde dafür geändert.

## Phase HC-00 — Projektgrundlage (✅ abgeschlossen, 2026-07-22)

- [x] HC-00.1 Repository und Grundstruktur anlegen
- [x] HC-00.2 Dokumentationsstruktur erstellen
- [x] HC-00.3 Technologieentscheidung dokumentieren (als offene Entscheidungen, siehe `ENTSCHEIDUNGEN.md`)
- [x] HC-00.4 Entwicklungs- und Produktionsumgebung definieren (Vorschlag, siehe `ARCHITEKTUR.md`)
- [x] HC-00.5 Sicherheitsgrundregeln festhalten (siehe `SICHERHEIT.md`)
- [x] HC-00.6 Teststrategie festlegen (siehe `TESTPLAN.md`)

**Abnahmekriterium:** Projekt lässt sich lokal starten, Dokumentation ist vorhanden und die grundlegenden Prüfungen laufen. Der Dokumentationsteil ist mit HC-00 erfüllt. Bericht: `docs/fortschritt/HC-00.md`.

## Architekturgrundentscheidungen (✅ abgeschlossen, 2026-07-22)

Nach dem HC-00-Basiscommit (`e79d386`) wurden alle sechs Architekturgrundentscheidungen in `docs/ENTSCHEIDUNGEN.md` verbindlich entschieden (Status „Angenommen"): ADR-001 bis ADR-006. Bericht: `docs/fortschritt/HC-00-ADR.md`.

## Phase HC-01 — Technisches Fundament (✅ abgeschlossen, 2026-07-22)

- [x] Monorepo-Struktur (`backend/`, `frontend/`, `shared/`), Node.js-Version, npm-Skripte
- [x] Strenge TypeScript-Konfiguration
- [x] Minimales Backend mit `GET /health`, `GET /version`, `GET /config`
- [x] SQLite-Datenbankgrundlage (Drizzle ORM + `better-sqlite3`), erste technische Migration
- [x] Zentrale Datenbankschicht (Connection, Pragmas, Transaktionen, Health-Check)
- [x] Minimales React-Frontend (Statusseite, lädt echte API-Daten)
- [x] Shared Contracts zwischen Frontend und Backend
- [x] Konfiguration/Umgebungsvariablen, Logging
- [x] Docker-Grundlage (Dockerfile, docker-compose.yml)
- [x] Unit-, Integrations- und E2E-Testgrundlage
- [x] Spezifikationsstruktur (`docs/specs/`)

**Abnahmekriterium:** Projekt lässt sich lokal und per Docker starten, baut erfolgreich, öffnet eine SQLite-Datenbank, führt Migrationen aus, stellt eine minimale API und ein minimales Frontend bereit, Tests laufen erfolgreich. Keine medizinische Fachlogik. Bericht: `docs/fortschritt/HC-01.md`.

## Phase HC-02 — Medizinische Stammdaten (✅ abgeschlossen, 2026-07-23)

_Entspricht einem Teilbereich von „Phase HC-01" in `docs/PROJEKT.md` Abschnitt 14. Ursprünglich als breitere „Datenbankgrundlage" beschrieben; am 2026-07-22 auf Stammdaten abgegrenzt (siehe `docs/fortschritt/HC-02-Spezifikation.md`) — Modellierung von Arztbesuchen, Fahrten/Kosten und Medikamenten ist in die jeweils dafür vorgesehenen späteren Phasen verschoben (HC-05, HC-06, HC-07), Audit-Logging bleibt bei HC-03.6._

- [x] HC-02.1 Fachliche Spezifikation (Ärzte, Einrichtungen, Fachrichtungen, Adressen, Zuordnungen) — `docs/specs/Stammdaten.md`
- [x] HC-02.2 Datenbankschema für Stammdaten entwerfen — `backend/src/database/schema/{addresses,specialties,doctors,medicalFacilities,doctorSpecialties,doctorFacilityAssignments}.ts`
- [x] HC-02.3 Migrationen für Stammdaten einführen — `backend/src/database/migrations/0001_amused_wild_pack.sql`
- [x] HC-02.4 Zentrale Datenzugriffsschicht für Stammdaten (ohne API/UI, siehe HC-04) — `backend/src/modules/masterData/`

**Abnahmekriterium:** Ärzte, Einrichtungen, Fachrichtungen und ihre Beziehungen können strukturiert gespeichert, gelesen und migriert werden. Arztbesuche, Fahrten/Kosten, Medikamente und das fachliche Audit-Log gehören nicht zu diesem Schritt. Schema, Fremdschlüssel, Constraints, Indizes und Migration seit HC-02.2 umgesetzt und automatisiert getestet (`backend/tests/integration/masterData.test.ts`); Zugriffsschicht seit HC-02.4 umgesetzt und automatisiert getestet (`backend/src/modules/masterData/`, `backend/tests/{unit,integration}/masterData/`). API/UI (HC-04) folgt separat. Bericht: `docs/fortschritt/HC-02.4.md`.

## Phase HC-03 — Authentifizierung und Sicherheit (✅ abgeschlossen, 2026-07-24)

_Entspricht „Phase HC-02" in `docs/PROJEKT.md` Abschnitt 14._

> **Hinweis zur Abgrenzung von HC-03 (2026-07-23):** Nach der fachlichen Spezifikation (`docs/specs/Authentifizierung.md`) und ADR-007 (`docs/ENTSCHEIDUNGEN.md`) wird HC-03 analog zu HC-02 in Spezifikation, Schema und Umsetzung unterteilt, statt der ursprünglich aus `docs/PROJEKT.md` übernommenen sieben Teilaufgaben. Die bisherigen Punkte „sichere Konfiguration" und „Rate Limiting" gehen in HC-03.5 auf. „Audit-Logging" (vormals HC-03.6) ist keine eigene HC-03-Teilaufgabe mehr: Authentifizierungs-relevante Ereignisse sind bereits über `sessions`/`login_attempts` selbst nachvollziehbar; das umfassendere fachliche Audit-Logging für Datenänderungen (siehe `docs/specs/Stammdaten.md`) bleibt ein eigenständiges, cross-cutting Vorhaben, das eine `userId` aus HC-03.2 voraussetzt, aber keiner festen HC-03-Nummer mehr zugeordnet ist. Keine Phasennummer wurde dafür geändert.

- [x] HC-03.1 Authentifizierungs- und Sicherheitskonzept (Spezifikation und ADR-007) — `docs/specs/Authentifizierung.md`
- [x] HC-03.2 Benutzer- und Sitzungsschema (Datenbankschema, Migration: `users`, `sessions`, `login_attempts`) — `backend/src/database/schema/{users,sessions,loginAttempts}.ts`, Migration `0002_peaceful_bushwacker.sql`
- [x] HC-03.3 Setup- und Passwortverwaltung (CLI-Ersteinrichtung, Argon2id, Passwort-Wiederherstellung) — `backend/src/modules/auth/`, `npm run auth:setup` / `npm run auth:reset-password`
- [x] HC-03.4 Login, Logout und Sitzungsprüfung (Login-API, Logout, Sitzungsprüfungs-Middleware) — `backend/src/modules/auth/`, `backend/src/api/auth.ts`, `backend/src/middleware/sessionCheckMiddleware.ts`
- [x] HC-03.5 CSRF, Rate Limiting und Sicherheitsheader — `backend/src/middleware/{csrfCheckMiddleware,originCheckMiddleware,securityHeadersMiddleware}.ts`, `backend/src/modules/auth/domain/{csrfVerification,originCheck,rateLimit}.ts`, `npm run auth:cleanup`

**Abnahmekriterium:** Unangemeldete Benutzer erhalten keinen Zugriff auf Gesundheitsdaten.

## Phase HC-04 — Ärzte und Einrichtungen

_Entspricht „Phase HC-03" in `docs/PROJEKT.md` Abschnitt 14._

- [ ] HC-04.1 Ärzte anlegen und bearbeiten
- [ ] HC-04.2 Einrichtungen anlegen und bearbeiten
- [ ] HC-04.3 Fachrichtungen verwalten
- [ ] HC-04.4 Suche und Filter
- [ ] HC-04.5 Archivierung

**Abnahmekriterium:** Ärzte und Einrichtungen können vollständig gepflegt und Arztbesuchen zugeordnet werden.

## Phase HC-05 — Arztbesuche und Kalender

_Entspricht „Phase HC-04" in `docs/PROJEKT.md` Abschnitt 14._

- [ ] HC-05.1 Arztbesuche anlegen
- [ ] HC-05.2 Arztbesuche bearbeiten
- [ ] HC-05.3 Statusverwaltung
- [ ] HC-05.4 Listenansicht
- [ ] HC-05.5 Kalenderansicht
- [ ] HC-05.6 Folgetermine
- [ ] HC-05.7 Besuchsdetails
- [ ] HC-05.8 Datenbankschema und Migration für Arztbesuche entwerfen und einführen (verschoben aus HC-02, siehe `docs/fortschritt/HC-02-Spezifikation.md`)

**Abnahmekriterium:** Geplante und vergangene Arztbesuche sind chronologisch und im Kalender sichtbar.

## Phase HC-06 — Fahrten und Kosten

_Entspricht „Phase HC-05" in `docs/PROJEKT.md` Abschnitt 14._

- [ ] HC-06.1 Fahrtendaten erfassen
- [ ] HC-06.2 tatsächliche Kilometer speichern
- [ ] HC-06.3 Kostenarten verwalten
- [ ] HC-06.4 steuerliche Jahreswerte konfigurieren
- [ ] HC-06.5 Jahresauswertung
- [ ] HC-06.6 CSV-Export
- [ ] HC-06.7 PDF-Export
- [ ] HC-06.8 Datenbankschema und Migration für Fahrten und Kosten entwerfen und einführen (verschoben aus HC-02, siehe `docs/fortschritt/HC-02-Spezifikation.md`)

**Abnahmekriterium:** Für ein Steuerjahr kann eine nachvollziehbare Übersicht aller medizinischen Fahrten und Kosten erstellt werden.

## Phase HC-07 — Medikamentenverwaltung

_Entspricht „Phase HC-06" in `docs/PROJEKT.md` Abschnitt 14._

- [ ] HC-07.1 Medikamente anlegen
- [ ] HC-07.2 Einnahme und Dosierung erfassen
- [ ] HC-07.3 Status verwalten
- [ ] HC-07.4 Historisierung
- [ ] HC-07.5 Arztzuordnung
- [ ] HC-07.6 Medikamentenplan
- [ ] HC-07.7 PDF-Export
- [ ] HC-07.8 Datenbankschema und Migration für Medikamente und Historisierung entwerfen und einführen (verschoben aus HC-02, siehe `docs/fortschritt/HC-02-Spezifikation.md`)

**Abnahmekriterium:** Aktuelle und frühere Medikation sind eindeutig und historisch nachvollziehbar.

## Phase HC-08 — Paperless-ngx-Integration

_Entspricht „Phase HC-07" in `docs/PROJEKT.md` Abschnitt 14._

- [ ] HC-08.1 API-Verbindung konfigurieren
- [ ] HC-08.2 Verbindung testen
- [ ] HC-08.3 Dokumente suchen
- [ ] HC-08.4 Dokumentmetadaten anzeigen
- [ ] HC-08.5 Dokumente mit Arztbesuchen verknüpfen
- [ ] HC-08.6 Dokumente in Paperless öffnen
- [ ] HC-08.7 Fehler- und Offline-Verhalten
- [ ] HC-08.8 Berechtigungen und Token-Schutz prüfen

**Abnahmekriterium:** Paperless-Dokumente können gesucht, angezeigt und mit HealthChron-Datensätzen verknüpft werden, ohne sie zu duplizieren.

## Phase HC-09 — Zeitleiste und zentrale Suche

_Entspricht „Phase HC-08" in `docs/PROJEKT.md` Abschnitt 14._

- [ ] HC-09.1 Gesundheitsereignisse zusammenführen
- [ ] HC-09.2 chronologische Zeitleiste
- [ ] HC-09.3 globale Suche
- [ ] HC-09.4 kombinierte Filter
- [ ] HC-09.5 Detailnavigation

**Abnahmekriterium:** Wichtige medizinische Ereignisse und Dokumente sind über eine gemeinsame Chronik auffindbar.

## Phase HC-10 — Exporte und Notfallübersicht

_Entspricht „Phase HC-09" in `docs/PROJEKT.md` Abschnitt 14._

- [ ] HC-10.1 Medikamentenübersicht
- [ ] HC-10.2 Arztbesuchsübersicht
- [ ] HC-10.3 Steuerjahresbericht
- [ ] HC-10.4 Notfallübersicht
- [ ] HC-10.5 PDF-Layout prüfen
- [ ] HC-10.6 CSV-Datenvalidierung

**Abnahmekriterium:** Alle vorgesehenen Berichte können vollständig und verständlich exportiert werden.

## Phase HC-11 — Backup und Restore

_Entspricht „Phase HC-10" in `docs/PROJEKT.md` Abschnitt 14._

- [ ] HC-11.1 Backup-Format definieren
- [ ] HC-11.2 Datenbankbackup
- [ ] HC-11.3 Konfigurationsbackup
- [ ] HC-11.4 Integritätsprüfung
- [ ] HC-11.5 Restore-Vorschau
- [ ] HC-11.6 kontrollierter Restore
- [ ] HC-11.7 Verify und Rollback
- [ ] HC-11.8 Restore-Dokumentation
- [ ] HC-11.9 praktischer Wiederherstellungstest

**Abnahmekriterium:** Ein vollständiges Backup wurde erfolgreich in einer getrennten Testumgebung wiederhergestellt.

## Phase HC-12 — Qualität und Freigabe

_Entspricht „Phase HC-11" in `docs/PROJEKT.md` Abschnitt 14._

- [ ] HC-12.1 Unit-Tests vervollständigen
- [ ] HC-12.2 API-Tests
- [ ] HC-12.3 E2E-Testmatrix
- [ ] HC-12.4 Sicherheitsprüfung
- [ ] HC-12.5 Datenschutzprüfung
- [ ] HC-12.6 Performanceprüfung
- [ ] HC-12.7 mobile Darstellung
- [ ] HC-12.8 Docker-Produktionsbuild
- [ ] HC-12.9 Benutzerabnahme
- [ ] HC-12.10 finale Freigabeentscheidung

**Abnahmekriterium:** Alle kritischen Tests sind bestanden, bekannte Restrisiken sind dokumentiert und die Anwendung ist wiederherstellbar.
