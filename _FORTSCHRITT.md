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

| Was | Wo |
|---|---|
| Vollständige Projektspezifikation (Roadmap HC-00…HC-11, Datenmodell, Sicherheitsanforderungen) | `docs/PROJEKT.md` |
| Roadmap, Architektur, Sicherheit, Testplan, Risiken, Entscheidungen | `docs/ROADMAP.md`, `docs/ARCHITEKTUR.md`, `docs/SICHERHEIT.md`, `docs/TESTPLAN.md`, `docs/RISIKEN.md`, `docs/ENTSCHEIDUNGEN.md` |
| Fortschrittsberichte pro Roadmap-Aufgabe | `docs/fortschritt/HC-XX.md` |
| Code | TODO: noch nicht vorhanden — Technologieentscheidung ist getroffen (ADR-006: React/TS, Node/TS, Drizzle ORM + better-sqlite3, Vitest, Playwright), Umsetzung beginnt erst mit HC-01 |

### Regeln & Grenzen

- Local-First: Gesundheitsdaten nur auf eigener Infrastruktur, keine ungefragte Übertragung an externe KI-/OCR-/Cloud-Dienste.
- Paperless-ngx bleibt einziges Dokumentenarchiv, keine Doppelspeicherung von Originaldokumenten.
- Medikamenten-/Diagnose-Historie darf nicht überschrieben werden, nur neue Versionseinträge.
- Keine Commits/Pushes ohne ausdrücklichen Auftrag; jede Datenbankänderung braucht eine Migration, bestehende Migrationen nachträglich nicht mehr ändern sobald produktiv genutzt.
- Eigenes Git-Repo seit HC-00 vorhanden (nicht mehr Teil des Cockpit-Home-Repos).
- ADR-001 bis ADR-006 in `docs/ENTSCHEIDUNGEN.md` sind verbindlich („Angenommen") — insbesondere SQLite als DB, eigenständige Anwendung (kein SymptoChron-Modul), Drizzle ORM + `better-sqlite3` (kein Prisma, keine reine SQL-Schicht) nicht ohne neue Entscheidung revidieren.
- Alle produktiven DB-Zugriffe ausschließlich über die zentrale serverseitige Datenbankschicht, nie direkt aus React/Browser (siehe ADR-006).
- Neue Ideen zuerst gegen Erfolgskriterien & Nicht-Ziele prüfen. Passt es nicht: als Backlog-Punkt unter „Offene Fragen" parken, nicht ungefragt umsetzen.

---

## Arbeitsstand (volatil — jede Session aktualisieren)

### Aktueller Stand

- HC-00 (Projektgrundlage) abgeschlossen und committed (`e79d386`).
- Alle sechs Architekturgrundentscheidungen verbindlich entschieden (Status „Angenommen"): SQLite, eigenständige Anwendung, Paperless-ngx als Dokumentensystem, Betriebsmodell, Paperless-Schnittstelle, Technologieauswahl (React/TS, Node/TS, Drizzle ORM + `better-sqlite3`, Vitest, Playwright). Diese ADR-Änderungen sind noch **uncommitted**.
- Weiterhin kein Code, kein `package.json`. HC-01 noch nicht begonnen.

### Nächster Schritt

HC-00-ADR committen; anschließend HC-01 — technisches Grundgerüst und Datenbankbasis beginnen.

### Offene Fragen / Blocker / Backlog

- [ ] ADR-007–009: Auth-Strategie, Backup-Verschlüsselung, PWA-Zeitpunkt (jeweils erst vor der zugehörigen Phase relevant, kein aktueller Blocker).
- [ ] ADR-Änderungen (`docs/ENTSCHEIDUNGEN.md`, `docs/ROADMAP.md`, `docs/ARCHITEKTUR.md`, `docs/SICHERHEIT.md`, `docs/RISIKEN.md`, Berichte) noch nicht committed — nur auf expliziten Auftrag.

### Log (neueste zuerst — max. 10 Einträge à max. 3 Zeilen)

- **2026-07-22** — ADR-006 final entschieden (Drizzle ORM + better-sqlite3, kein Prisma). Alle 6 Architekturgrundentscheidungen abgeschlossen. Noch nicht committed.
- **2026-07-22** — ADR-001 bis ADR-005 verbindlich entschieden, ADR-006 als Vergleich vorbereitet.
- **2026-07-22** — HC-00-Basiscommit `e79d386` erstellt.
- **2026-07-22** — HC-00 umgesetzt: Repo initialisiert, Doku-Struktur (`docs/`) angelegt.
- **2026-07-22** — Projekt ins Cockpit aufgenommen, `_FORTSCHRITT.md` angelegt.

---

## Cockpit-Kurzfassung (wird von `/cockpit` gelesen)

<!-- cockpit:summary -->
- **Status:** 🟢 aktiv
- **Stand:** HC-00 committed (`e79d386`). Alle 6 Architekturgrundentscheidungen entschieden (SQLite, eigenständig, Paperless-ngx, Betriebsmodell, Paperless-Schnittstelle, React/Node/Drizzle+better-sqlite3/Vitest/Playwright), noch uncommitted. Kein Code, HC-01 noch nicht begonnen.
- **Nächster Schritt:** HC-00-ADR committen, danach HC-01 (Datenbankgrundlage) starten.
- **Priorität:** P3
<!-- /cockpit:summary -->

---

## Budgets & Kompaktierung (Pflicht bei jedem Update)

- **Datei gesamt:** max. ~120 Zeilen / ~10 KB. Drüber: sofort kompaktieren, nicht aufschieben.
- **Log:** max. 10 Einträge à max. 3 Zeilen. Überzählige (älteste) Einträge nach `_FORTSCHRITT-ARCHIV.md` im selben Ordner **verschieben** (anlegen falls fehlt, neueste oben) — nie löschen.
- **Aktueller Stand:** beschreibt nur die Gegenwart. Erledigtes und Überholtes raus; die Historie steht im Log bzw. Archiv.
- **Archiv wird nicht mitgelesen:** `_FORTSCHRITT-ARCHIV.md` beim Session-Start ignorieren; nur öffnen, wenn explizit nach Historie gefragt ist.
