# HealthChron — Fortschritt

**Letzte Aktualisierung:** 2026-07-22
**Status:** 🟢 aktiv
**Priorität:** P3 (irgendwann)

> Einstiegspunkt für jede Session und jeden Agenten zu diesem Projekt. Zuerst lesen, dann arbeiten. Das **Briefing** macht das Projekt ohne Vorwissen bearbeitbar, der **Arbeitsstand** sagt, wo es weitergeht. Nach jeder Arbeitseinheit den Arbeitsstand aktualisieren und dabei die Budgets einhalten (siehe unten).

---

## Briefing (stabil — nur bei echten Projekt-Änderungen anfassen)

### Worum es geht

HealthChron (Arbeitstitel, noch nicht final) ist eine persönliche, selbst gehostete elektronische Krankenakte für eine einzelne Person. Sie verwaltet Arztbesuche, Ärzte/Einrichtungen, Medikamente (historisiert), Fahrten und medizinische Kosten (u. a. für die Steuererklärung) sowie eine chronologische Gesundheitszeitleiste. Medizinische Originaldokumente bleiben in Paperless-ngx, HealthChron speichert nur Verweise/Metadaten dazu. Ersetzt ausdrücklich keine ärztliche Beratung und trifft keine medizinischen Entscheidungen.

### Erfolgskriterien & Nicht-Ziele

- ✅ Definition of Done pro Aufgabe (siehe `docs/PROJEKT.md` Abschnitt 15): Funktion umgesetzt, Tests + Lint + Build grün, Migrationen geprüft, Doku aktualisiert, Restrisiken dokumentiert.
- ✅ Backup/Restore praktisch getestet gilt als Teil des Kernumfangs, nicht als Kür.
- 🚫 Keine automatischen Diagnosen/Therapieempfehlungen, keine erfundenen medizinischen Daten (Diagnosen, PZN, Dosierungen, Laborwerte).
- 🚫 Keine Kommunikation mit Arztpraxen/Krankenkassen-ePA, keine Rezeptbestellungen, kein Mehrmandantenbetrieb, keine ungeprüfte KI-Auswertung medizinischer Dokumente (vollständige Liste: `docs/PROJEKT.md` Abschnitt 6).
- 🚫 Eigenständige Anwendung (ADR-002) — keine Integration in `[[symptochron]]`.

### Schlüsseldateien & Orte

| Was                                                                                         | Wo                                                                                                           |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Vollständige Projektspezifikation (Original-Roadmap, Datenmodell, Sicherheitsanforderungen) | `docs/PROJEKT.md` (Original, unverändert — eigene Nummerierung)                                              |
| Aktuelle Roadmap (umnummeriert seit HC-01)                                                  | `docs/ROADMAP.md`                                                                                            |
| Architektur, Sicherheit, Testplan, Risiken, Entscheidungen                                  | `docs/ARCHITEKTUR.md`, `docs/SICHERHEIT.md`, `docs/TESTPLAN.md`, `docs/RISIKEN.md`, `docs/ENTSCHEIDUNGEN.md` |
| Fortschrittsberichte pro Roadmap-Aufgabe                                                    | `docs/fortschritt/HC-XX.md`                                                                                  |
| Fachliche Spezifikationen                                                                   | `docs/specs/*.md` (`Stammdaten.md` ausgefüllt seit HC-02.1, übrige neun Stubs noch offen)                    |
| Backend (Express, Drizzle, SQLite)                                                          | `backend/src/` (Einstieg: `server.ts`, `app.ts`)                                                             |
| Frontend (React-Statusseite)                                                                | `frontend/src/` (Einstieg: `main.tsx`, `pages/StatusPage.tsx`)                                               |
| Gemeinsame API-Vertragstypen                                                                | `shared/src/`                                                                                                |
| Docker                                                                                      | `Dockerfile`, `docker-compose.yml`                                                                           |
| Lokal starten                                                                               | `npm install && npm run db:migrate && npm run dev` (siehe `README.md`)                                       |

### Regeln & Grenzen

- Local-First: Gesundheitsdaten nur auf eigener Infrastruktur, keine ungefragte Übertragung an externe KI-/OCR-/Cloud-Dienste.
- Paperless-ngx bleibt einziges Dokumentenarchiv, keine Doppelspeicherung von Originaldokumenten.
- Medikamenten-/Diagnose-Historie darf nicht überschrieben werden, nur neue Versionseinträge.
- Keine Commits/Pushes ohne ausdrücklichen Auftrag; jede Datenbankänderung braucht eine Migration, bestehende Migrationen nachträglich nicht mehr ändern sobald produktiv genutzt.
- Eigenes Git-Repo seit HC-00 vorhanden (nicht mehr Teil des Cockpit-Home-Repos).
- ADR-001 bis ADR-006 in `docs/ENTSCHEIDUNGEN.md` sind verbindlich („Angenommen") — insbesondere SQLite als DB, eigenständige Anwendung (kein SymptoChron-Modul), Drizzle ORM + `better-sqlite3` (kein Prisma, keine reine SQL-Schicht) nicht ohne neue Entscheidung revidieren.
- Alle produktiven DB-Zugriffe ausschließlich über die zentrale serverseitige Datenbankschicht (`backend/src/database/`), nie direkt aus React/Browser (siehe ADR-006).
- `docs/ROADMAP.md`-Nummerierung ist seit HC-01 um eins gegenüber `docs/PROJEKT.md` Abschnitt 14 verschoben (siehe Hinweis am Anfang von `docs/ROADMAP.md`) — `docs/PROJEKT.md` selbst nicht umnummerieren.
- Noch keine medizinische Fachlogik, keine Ärzte-/Arztbesuchs-/Medikamenten-Tabellen — nur `settings`/`audit_log` (rein technisch).
- Migrationen laufen explizit (`npm run db:migrate`), Server bricht Start bei nicht migriertem Schema ab — keine automatische Migration beim Produktivstart einführen ohne neue Entscheidung.
- Neue Ideen zuerst gegen Erfolgskriterien & Nicht-Ziele prüfen. Passt es nicht: als Backlog-Punkt unter „Offene Fragen" parken, nicht ungefragt umsetzen.

---

## Arbeitsstand (volatil — jede Session aktualisieren)

### Aktueller Stand

- HC-01 (technisches Fundament) umgesetzt und vollständig verifiziert: Monorepo (backend/frontend/shared), API (`/api/health`, `/api/version`, `/api/config`), SQLite über Drizzle ORM + `better-sqlite3` mit erster Migration, React-Statusseite, Docker (Build/Migrate/Healthcheck/Datenpersistenz getestet), 34 Tests grün, Lint/Format sauber. **Abgeschlossen**, committed als `918da16bce0ceb6fa0c38bafd224d17bd26206d0` (`feat: establish HealthChron technical foundation HC-01`).
- Roadmap umnummeriert: HC-01 „Technisches Fundament" neu eingeschoben, alle Original-Phasen aus `docs/PROJEKT.md` um eins verschoben (siehe `docs/ROADMAP.md`).
- HC-02 (Medizinische Stammdaten) fachlich spezifiziert (`docs/specs/Stammdaten.md`, `docs/fortschritt/HC-02-Spezifikation.md`), Roadmap entsprechend abgegrenzt. Noch keine Migration, kein Schema, keine API, keine UI. HC-02.1 erledigt, HC-02.2–.4 offen.
- Keine medizinische Fachlogik implementiert.

### Nächster Schritt

HC-02-Spezifikation prüfen und freigeben; danach Datenbankschema und Migration umsetzen (HC-02.2 ff.).

### Offene Fragen / Blocker / Backlog

- [ ] ADR-010 (UUIDv7 für fachliche Primärschlüssel, Status „Vorgeschlagen") vor HC-02.2 endgültig bestätigen.
- [ ] Neun offene Fragen aus `docs/specs/Stammdaten.md` vor HC-02.2 klären (u. a. Constraint- vs. Anwendungslogik für `is_primary`, Kontaktstruktur, Titel-Feld).
- [ ] ADR-007–009: Auth-Strategie (vor HC-03), Backup-Verschlüsselung (vor HC-11), PWA-Zeitpunkt (nach HC-05) — kein aktueller Blocker.
- [ ] `journal_mode` (aktuell „delete") vor HC-11 „Backup und Restore" gegen WAL neu bewerten (siehe `docs/RISIKEN.md`).
- [ ] Dev-Tooling-Sicherheitslücken (esbuild/Vite/Vitest, Risiko 14 in `docs/RISIKEN.md`) — Fix erfordert Major-Upgrade, noch nicht eingeplant.

### Log (neueste zuerst — max. 10 Einträge à max. 3 Zeilen)

- **2026-07-22** — HC-02 spezifiziert (nicht implementiert): Ärzte, Einrichtungen, Fachrichtungen, Adressen, Zuordnungen. Roadmap abgegrenzt, 4 neue Risiken, ADR-010 vorgeschlagen.
- **2026-07-22** — HC-01 committed (`918da16`): Monorepo, API, SQLite/Drizzle, Frontend, Docker, 34/34 Tests + 1/1 E2E grün, Format/Lint/Build/DB-Check/Docker-Healthcheck erfolgreich verifiziert.
- **2026-07-22** — ADR-006 final entschieden (Drizzle ORM + better-sqlite3, kein Prisma). Alle 6 Architekturgrundentscheidungen abgeschlossen, committed (`efeeea4`).
- **2026-07-22** — HC-00-Basiscommit `e79d386` erstellt.
- **2026-07-22** — HC-00 umgesetzt: Repo initialisiert, Doku-Struktur (`docs/`) angelegt.
- **2026-07-22** — Projekt ins Cockpit aufgenommen, `_FORTSCHRITT.md` angelegt.

---

## Cockpit-Kurzfassung (wird von `/cockpit` gelesen)

<!-- cockpit:summary -->

- **Status:** 🟢 aktiv
- **Stand:** HC-01 abgeschlossen und committed (`918da16`). HC-02 (Medizinische Stammdaten) fachlich spezifiziert, noch nicht implementiert — kein Schema, keine Migration, keine API, keine UI.
- **Nächster Schritt:** HC-02-Spezifikation prüfen und freigeben, danach Datenbankschema und Migration umsetzen.
- **Priorität:** P3

<!-- /cockpit:summary -->

---

## Budgets & Kompaktierung (Pflicht bei jedem Update)

- **Datei gesamt:** max. ~120 Zeilen / ~10 KB. Drüber: sofort kompaktieren, nicht aufschieben.
- **Log:** max. 10 Einträge à max. 3 Zeilen. Überzählige (älteste) Einträge nach `_FORTSCHRITT-ARCHIV.md` im selben Ordner **verschieben** (anlegen falls fehlt, neueste oben) — nie löschen.
- **Aktueller Stand:** beschreibt nur die Gegenwart. Erledigtes und Überholtes raus; die Historie steht im Log bzw. Archiv.
- **Archiv wird nicht mitgelesen:** `_FORTSCHRITT-ARCHIV.md` beim Session-Start ignorieren; nur öffnen, wenn explizit nach Historie gefragt ist.
