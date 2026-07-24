# HealthChron — Fortschritt

**Letzte Aktualisierung:** 2026-07-24 (HC-03.5)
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
- Seit HC-02.2 zusätzlich Stammdaten-Tabellen (`doctors`, `medical_facilities`, `specialties`, `addresses`, `doctor_specialties`, `doctor_facility_assignments`). Seit HC-02.4 zentrale Datenzugriffsschicht dafür unter `backend/src/modules/masterData/` (Repositories, keine generische Basisklasse, siehe `docs/fortschritt/HC-02.4.md`) — noch keine API/UI, keine Arztbesuchs-/Medikamenten-Tabellen.
- Migrationen laufen explizit (`npm run db:migrate`), Server bricht Start bei nicht migriertem Schema ab — keine automatische Migration beim Produktivstart einführen ohne neue Entscheidung.
- Neue Ideen zuerst gegen Erfolgskriterien & Nicht-Ziele prüfen. Passt es nicht: als Backlog-Punkt unter „Offene Fragen" parken, nicht ungefragt umsetzen.

---

## Arbeitsstand (volatil — jede Session aktualisieren)

### Aktueller Stand

- HC-01 abgeschlossen und committed (`918da16`, Details `docs/fortschritt/HC-01.md`). Roadmap seither umnummeriert (siehe `docs/ROADMAP.md`).
- HC-02 (Medizinische Stammdaten) **vollständig abgeschlossen**: Spezifikation, Schema+Migration, zentrale Datenzugriffsschicht `backend/src/modules/masterData/` (sechs eigenständige Repositories, keine generische Basisklasse). ADR-010 (UUIDv7) „Angenommen". 243/243 Tests grün. Details: `docs/fortschritt/HC-02-Schema.md`, `docs/fortschritt/HC-02.4.md`. API/UI (HC-04) noch offen.
- HC-03 (Authentifizierung und Sicherheit) **vollständig abgeschlossen**, alle fünf Teilaufgaben: `docs/specs/Authentifizierung.md` spezifiziert, ADR-007 entschieden und vollständig umgesetzt (serverseitige Sessions, Argon2id, sitzungsgebundenes CSRF, CLI-Setup). Schema+Migration seit HC-03.2, CLI-Ersteinrichtung + Passwort-Wiederherstellung seit HC-03.3, Login-API/Logout/Sitzungsprüfung seit HC-03.4. Seit HC-03.5 zusätzlich CSRF-Prüfung (Header + zeitkonstanter Vergleich), Login-CSRF-Schutz über Origin/Referer, Rate Limiting (Konto- und Quell-Fingerprint, inkl. In-Prozess-Reservierung gegen die anfangs unterschätzte Race Condition, siehe Risiko 39), Trusted-Proxy-Konfiguration, Sicherheitsheader, `__Host-`-Cookie-Härtung, Bereinigungs-CLI (`npm run auth:cleanup`), Sitzungswiderruf bei Passwort-Reset. 96 neue Tests (536/536 Backend gesamt grün, uncommitted, commitbereit).

### Nächster Schritt

HC-04 (Ärzte und Einrichtungen: Anlegen/Bearbeiten, Fachrichtungen, Suche/Filter, Archivierung — API/UI auf Basis der seit HC-02.4 bestehenden `masterData`-Datenzugriffsschicht) umsetzen.

### Offene Fragen / Blocker / Backlog

- [ ] Verbleibende offene Fragen aus `docs/specs/Stammdaten.md` vor HC-04 klären (u. a. Kontaktstruktur, Titel-Feld, Archivierung eines Arztes mit aktiver Zuordnung: blockieren oder nur warnen?).
- [ ] `display_name`-Synchronisation zu `title`/`first_name`/`last_name` in der künftigen API-Schicht entscheiden (Repository liefert bereits `effectiveDisplayName` als Ableitung, siehe `docs/fortschritt/HC-02.4.md`).
- [ ] ADR-008–009: Backup-Verschlüsselung (vor HC-11), PWA-Zeitpunkt (nach HC-05) — kein aktueller Blocker. ADR-007 (Auth-Strategie) seit HC-03.1 entschieden.
- [ ] `journal_mode` (aktuell „delete") vor HC-11 „Backup und Restore" gegen WAL neu bewerten (siehe `docs/RISIKEN.md`).
- [ ] Dev-Tooling-Sicherheitslücken (esbuild/Vite/Vitest, Risiko 14 in `docs/RISIKEN.md`) — Fix erfordert Major-Upgrade, noch nicht eingeplant.

### Log (neueste zuerst — max. 10 Einträge à max. 3 Zeilen)

- **2026-07-24** — HC-03.5 umgesetzt: CSRF-Prüfung (Header + zeitkonstanter Vergleich), Login-CSRF via Origin/Referer, Rate Limiting (5 Fehlversuche/Konto, 20 Versuche/Quelle je 15 Min.) inkl. In-Prozess-Reservierung gegen eine anfangs unterschätzte Race Condition (Risiko 39), Trusted-Proxy-Konfiguration, Sicherheitsheader, `__Host-`-Cookie, Bereinigungs-CLI. 96 neue Tests (536/536 grün). HC-03 damit vollständig abgeschlossen.
- **2026-07-24** — HC-03.4 umgesetzt: Login-API, Logout (inkl. „auf allen Geräten"), Sitzungsprüfungs-Middleware, Session-/CSRF-Token-Erzeugung, sichere Cookies (`SameSite=Strict` bestätigt), transparentes Argon2id-Rehashing. 86 neue Tests (440/440 grün). 4 neue Risiken (31–34), noch keine CSRF-Prüfung/Rate Limiting.
- **2026-07-24** — HC-03.3 umgesetzt: CLI-Ersteinrichtung + Passwort-Wiederherstellung (`backend/src/modules/auth/`), Argon2id (OWASP-Mindestparameter), 93 neue Tests (347/347 grün). 3 neue Risiken (28–30), weiterhin kein Login-/Session-/CSRF-Code.
- **2026-07-23** — HC-03.2 umgesetzt: Schema+Migration für `users`/`sessions`/`login_attempts` (UUIDv7, Constraints, Indizes, FK RESTRICT), 43 neue Integrationstests (286/286 grün). 4 neue Risiken (24–27), kein Login-/Session-Code.
- **2026-07-23** — HC-03.1 spezifiziert (nicht implementiert): Authentifizierung/Sitzungen, ADR-007 angenommen (serverseitige Sessions, Argon2id, sitzungsgebundenes CSRF, CLI-Setup). Roadmap HC-03 auf 5 Teilaufgaben re-skaliert, 1 neues Risiko (23).
- **2026-07-23** — HC-02.4 umgesetzt: zentrale Datenzugriffsschicht (6 Repositories, keine Basisklasse), 173 neue Tests (76 Unit + 97 Integration), keine Schemaänderung. HC-02 damit vollständig abgeschlossen.
- **2026-07-23** — HC-02.2 vollständig nachverifiziert (kein neuer Commit, bereits committed): `format:check`-Lücke behoben, 4 fehlende Tests ergänzt (70/70 grün), Mermaid-ER-Diagramm ergänzt, Doku aktualisiert.
- **2026-07-22** — HC-02.2/.3 umgesetzt: Schema+Migration für 6 Stammdaten-Tabellen, FK/Constraints/Indizes, 32 neue Tests (66/66 grün). ADR-010 angenommen.
- **2026-07-22** — HC-02 spezifiziert (nicht implementiert): Ärzte, Einrichtungen, Fachrichtungen, Adressen, Zuordnungen. Roadmap abgegrenzt, 4 neue Risiken, ADR-010 vorgeschlagen.
- **2026-07-22** — HC-01 committed (`918da16`): Monorepo, API, SQLite/Drizzle, Frontend, Docker, 34/34 Tests + 1/1 E2E grün, Format/Lint/Build/DB-Check/Docker-Healthcheck erfolgreich verifiziert.

Ältere Einträge: `_FORTSCHRITT-ARCHIV.md`.

---

## Cockpit-Kurzfassung (wird von `/cockpit` gelesen)

<!-- cockpit:summary -->

- **Status:** 🟢 aktiv
- **Stand:** HC-01/HC-02 abgeschlossen, noch keine API/UI. HC-03 (Authentifizierung und Sicherheit) **vollständig abgeschlossen** (alle 5 Teilaufgaben, 536/536 Backend-Tests grün).
- **Nächster Schritt:** HC-04 (Ärzte und Einrichtungen, API/UI) umsetzen.
- **Priorität:** P3

<!-- /cockpit:summary -->

---

## Budgets & Kompaktierung (Pflicht bei jedem Update)

- **Datei gesamt:** max. ~120 Zeilen / ~10 KB. Drüber: sofort kompaktieren, nicht aufschieben.
- **Log:** max. 10 Einträge à max. 3 Zeilen. Überzählige (älteste) Einträge nach `_FORTSCHRITT-ARCHIV.md` im selben Ordner **verschieben** (anlegen falls fehlt, neueste oben) — nie löschen.
- **Aktueller Stand:** beschreibt nur die Gegenwart. Erledigtes und Überholtes raus; die Historie steht im Log bzw. Archiv.
- **Archiv wird nicht mitgelesen:** `_FORTSCHRITT-ARCHIV.md` beim Session-Start ignorieren; nur öffnen, wenn explizit nach Historie gefragt ist.
