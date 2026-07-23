# HealthChron — Fortschritt

**Letzte Aktualisierung:** 2026-07-23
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
- Seit HC-02.2 zusätzlich Stammdaten-Tabellen (`doctors`, `medical_facilities`, `specialties`, `addresses`, `doctor_specialties`, `doctor_facility_assignments`), rein Schema-Ebene — noch keine medizinische Fachlogik, keine Arztbesuchs-/Medikamenten-Tabellen, keine API/UI darauf.
- Migrationen laufen explizit (`npm run db:migrate`), Server bricht Start bei nicht migriertem Schema ab — keine automatische Migration beim Produktivstart einführen ohne neue Entscheidung.
- Neue Ideen zuerst gegen Erfolgskriterien & Nicht-Ziele prüfen. Passt es nicht: als Backlog-Punkt unter „Offene Fragen" parken, nicht ungefragt umsetzen.

---

## Arbeitsstand (volatil — jede Session aktualisieren)

### Aktueller Stand

- HC-01 (technisches Fundament) abgeschlossen und committed (`918da16`, Details `docs/fortschritt/HC-01.md`). Roadmap seither umnummeriert (siehe `docs/ROADMAP.md`).
- HC-02 (Medizinische Stammdaten): HC-02.1–.3 abgeschlossen (Spezifikation + Schema + Migration, sechs Tabellen mit FK/Constraints/Indizes, 70/70 Tests grün). ADR-010 (UUIDv7) „Angenommen". HC-02.4 (Datenzugriffsschicht) und API/UI (HC-04) offen. Drei dokumentierte Abweichungen von der Spezifikation in `doctors` (`phone`/`email`, `ui_color`, persistiertes `display_name`) sind bestätigt (Teil des beauftragten HC-02.2-Scopes) — siehe `docs/fortschritt/HC-02-Schema.md`.
- Vollständige Nachverifikation am 2026-07-23: `format:check` (zuvor nicht geprüft, Formatierungsdrift auf drei Schemadateien behoben), Lint, Build, Migration gegen leere Testdatenbank, `db:check` erneut grün; vier fehlende Testfälle ergänzt (UUID-Eindeutigkeit, doppelter Primärschlüssel, Hausnummer mit Buchstaben, PLZ mit führender Null); Mermaid-ER-Diagramm in `docs/specs/Stammdaten.md` ergänzt.
- Keine medizinische Fachlogik implementiert.

### Nächster Schritt

HC-02.4 (zentrale Datenzugriffsschicht für Stammdaten) umsetzen, dabei klären, wie `display_name` synchron zu `title`/`first_name`/`last_name` gehalten wird.

### Offene Fragen / Blocker / Backlog

- [ ] Verbleibende offene Fragen aus `docs/specs/Stammdaten.md` vor HC-02.4 klären (u. a. Kontaktstruktur, Titel-Feld, Überschneidungsvalidierung).
- [ ] ADR-007–009: Auth-Strategie (vor HC-03), Backup-Verschlüsselung (vor HC-11), PWA-Zeitpunkt (nach HC-05) — kein aktueller Blocker.
- [ ] `journal_mode` (aktuell „delete") vor HC-11 „Backup und Restore" gegen WAL neu bewerten (siehe `docs/RISIKEN.md`).
- [ ] Dev-Tooling-Sicherheitslücken (esbuild/Vite/Vitest, Risiko 14 in `docs/RISIKEN.md`) — Fix erfordert Major-Upgrade, noch nicht eingeplant.

### Log (neueste zuerst — max. 10 Einträge à max. 3 Zeilen)

- **2026-07-23** — HC-02.2 vollständig nachverifiziert (kein neuer Commit, bereits committed): `format:check`-Lücke behoben, 4 fehlende Tests ergänzt (70/70 grün), Mermaid-ER-Diagramm ergänzt, Doku aktualisiert.
- **2026-07-22** — HC-02.2/.3 umgesetzt: Schema+Migration für 6 Stammdaten-Tabellen, FK/Constraints/Indizes, 32 neue Tests (66/66 grün). ADR-010 angenommen.
- **2026-07-22** — HC-02 spezifiziert (nicht implementiert): Ärzte, Einrichtungen, Fachrichtungen, Adressen, Zuordnungen. Roadmap abgegrenzt, 4 neue Risiken, ADR-010 vorgeschlagen.
- **2026-07-22** — HC-01 committed (`918da16`): Monorepo, API, SQLite/Drizzle, Frontend, Docker, 34/34 Tests + 1/1 E2E grün, Format/Lint/Build/DB-Check/Docker-Healthcheck erfolgreich verifiziert.
- **2026-07-22** — ADR-006 final entschieden (Drizzle ORM + better-sqlite3, kein Prisma). Alle 6 Architekturgrundentscheidungen abgeschlossen, committed (`efeeea4`).

Ältere Einträge: `_FORTSCHRITT-ARCHIV.md`.

---

## Cockpit-Kurzfassung (wird von `/cockpit` gelesen)

<!-- cockpit:summary -->

- **Status:** 🟢 aktiv
- **Stand:** HC-01 abgeschlossen (`918da16`). HC-02.1–.3 abgeschlossen und vollständig nachverifiziert: Stammdaten spezifiziert und als Datenbankschema/Migration umgesetzt (70/70 Tests grün), noch keine API/UI.
- **Nächster Schritt:** HC-02.4 (zentrale Datenzugriffsschicht für Stammdaten) umsetzen.
- **Priorität:** P3

<!-- /cockpit:summary -->

---

## Budgets & Kompaktierung (Pflicht bei jedem Update)

- **Datei gesamt:** max. ~120 Zeilen / ~10 KB. Drüber: sofort kompaktieren, nicht aufschieben.
- **Log:** max. 10 Einträge à max. 3 Zeilen. Überzählige (älteste) Einträge nach `_FORTSCHRITT-ARCHIV.md` im selben Ordner **verschieben** (anlegen falls fehlt, neueste oben) — nie löschen.
- **Aktueller Stand:** beschreibt nur die Gegenwart. Erledigtes und Überholtes raus; die Historie steht im Log bzw. Archiv.
- **Archiv wird nicht mitgelesen:** `_FORTSCHRITT-ARCHIV.md` beim Session-Start ignorieren; nur öffnen, wenn explizit nach Historie gefragt ist.
