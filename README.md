# HealthChron

Persönliche, selbst gehostete elektronische Krankenakte für eine einzelne Person. Ersetzt keine ärztliche Beratung. Vollständige Spezifikation: [`docs/PROJEKT.md`](docs/PROJEKT.md).

Aktueller Stand: HC-01 (technisches Fundament). Es gibt noch keine fachlichen Funktionen (Arztbesuche, Medikamente, Dokumente, ...) — nur die technische Grundlage (API-Skelett, Datenbankschicht, Frontend-Statusseite, Docker). Siehe [`docs/ROADMAP.md`](docs/ROADMAP.md) und [`docs/fortschritt/`](docs/fortschritt/).

## Technologie-Stack

Verbindlich entschieden in [`docs/ENTSCHEIDUNGEN.md`](docs/ENTSCHEIDUNGEN.md) (ADR-001 bis ADR-006):

- TypeScript durchgängig
- React (Frontend), Node.js + Express (Backend)
- SQLite als produktive Datenbank, Zugriff über Drizzle ORM + `better-sqlite3`, Migrationen über Drizzle Kit
- Vitest (Unit-/Integrationstests), Playwright (E2E)
- Node.js **v24 (LTS „Krypton")** — siehe `engines` in `package.json` und `docs/ARCHITEKTUR.md`

## Voraussetzungen

- Node.js `^24.0.0` (z. B. via [nvm](https://github.com/nvm-sh/nvm): `nvm install 24 && nvm use 24`)
- Zum Kompilieren von `better-sqlite3` aus dem Quellcode: ein C++-Compiler (in Docker bereits eingerichtet, siehe `Dockerfile`)

## Lokale Entwicklung

```bash
npm install
cp .env.example .env          # bei Bedarf anpassen, .env wird nie committed
npm run db:migrate            # Migrationen gegen ./data/healthchron.db anwenden
npm run dev                   # Backend (Port 3000) + Frontend-Dev-Server (Port 5173) parallel
```

Der Frontend-Dev-Server proxyt `/api/*` zum Backend (siehe `frontend/vite.config.ts`). Im Produktions-/Docker-Fall liefert das Backend das gebaute Frontend direkt mit aus (ein Prozess, ein Port, siehe `docs/ARCHITEKTUR.md`).

## Wichtige Skripte

| Skript                                     | Zweck                                                                       |
| ------------------------------------------ | --------------------------------------------------------------------------- |
| `npm run dev`                              | Backend + Frontend parallel im Dev-Modus                                    |
| `npm run build`                            | Backend + Frontend produktiv bauen                                          |
| `npm start`                                | Gebautes Backend starten (liefert auch das gebaute Frontend aus)            |
| `npm test`                                 | Unit- und Integrationstests (Backend + Frontend)                            |
| `npm run test:unit` / `test:integration`   | Nur Unit- bzw. nur Integrationstests                                        |
| `npm run test:e2e`                         | Playwright-E2E-Test (baut, migriert eine Testdatenbank, startet den Server) |
| `npm run lint` / `format` / `format:check` | ESLint / Prettier                                                           |
| `npm run db:generate`                      | Neue Migration aus dem Drizzle-Schema erzeugen                              |
| `npm run db:migrate`                       | Migrationen anwenden (expliziter Befehl, siehe unten)                       |
| `npm run db:check`                         | Technischen DB-Zustand prüfen (Pragmas, Tabellen, Migrationsstand)          |

## Migrationen: expliziter Befehl statt automatischem Start

Der Server bricht den Start bewusst ab, wenn das Schema nicht migriert ist (`npm run db:migrate` fehlt), statt beim Hochfahren automatisch zu migrieren — siehe `docs/fortschritt/HC-01.md`, Abschnitt „Migrationsstrategie". Nach jedem `docker compose up` auf einem frischen Volume also einmalig:

```bash
docker compose run --rm healthchron node backend/dist/database/migrateCli.js
```

## Docker

```bash
docker compose build
docker compose up -d
docker compose run --rm healthchron node backend/dist/database/migrateCli.js   # nur beim ersten Start / frischem Volume
docker compose ps                                                              # Healthcheck-Status prüfen
```

Die Datenbank liegt im benannten Volume `healthchron-data` (`/app/data` im Container) und bleibt über Neustarts hinweg erhalten.

## Dokumentation

- [`docs/PROJEKT.md`](docs/PROJEKT.md) — vollständige Spezifikation
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — Phasen HC-00 bis HC-12
- [`docs/ARCHITEKTUR.md`](docs/ARCHITEKTUR.md) — Architektur, Datenmodell
- [`docs/SICHERHEIT.md`](docs/SICHERHEIT.md) — Sicherheitsgrundregeln
- [`docs/TESTPLAN.md`](docs/TESTPLAN.md) — Teststrategie, Definition of Done
- [`docs/RISIKEN.md`](docs/RISIKEN.md) — bekannte Projektrisiken
- [`docs/ENTSCHEIDUNGEN.md`](docs/ENTSCHEIDUNGEN.md) — Architekturentscheidungen (ADRs)
- [`docs/specs/`](docs/specs/) — fachliche Spezifikationen (noch nicht ausgefüllt)
- [`docs/fortschritt/`](docs/fortschritt/) — Fortschrittsberichte pro Roadmap-Aufgabe
