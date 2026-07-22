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

- ✅ Definition of Done pro Aufgabe (siehe `PROJEKT.md` Abschnitt 15): Funktion umgesetzt, Tests + Lint + Build grün, Migrationen geprüft, Doku aktualisiert, Restrisiken dokumentiert.
- ✅ Backup/Restore praktisch getestet gilt als Teil des Kernumfangs, nicht als Kür.
- 🚫 Keine automatischen Diagnosen/Therapieempfehlungen, keine erfundenen medizinischen Daten (Diagnosen, PZN, Dosierungen, Laborwerte).
- 🚫 Keine Kommunikation mit Arztpraxen/Krankenkassen-ePA, keine Rezeptbestellungen, kein Mehrmandantenbetrieb, keine ungeprüfte KI-Auswertung medizinischer Dokumente (vollständige Liste: `PROJEKT.md` Abschnitt 6).

### Schlüsseldateien & Orte

| Was | Wo |
|---|---|
| Vollständige Projektspezifikation (Roadmap HC-00…HC-11, Datenmodell, Sicherheitsanforderungen) | `docs/PROJEKT.md` |
| Roadmap, Architektur, Sicherheit, Testplan, Risiken, Entscheidungen | `docs/ROADMAP.md`, `docs/ARCHITEKTUR.md`, `docs/SICHERHEIT.md`, `docs/TESTPLAN.md`, `docs/RISIKEN.md`, `docs/ENTSCHEIDUNGEN.md` |
| Fortschrittsberichte pro Roadmap-Aufgabe | `docs/fortschritt/HC-XX.md` |
| Code | TODO: noch nicht vorhanden, offene Technologieentscheidung (siehe `ENTSCHEIDUNGEN.md`) blockiert den Start |

### Regeln & Grenzen

- Local-First: Gesundheitsdaten nur auf eigener Infrastruktur, keine ungefragte Übertragung an externe KI-/OCR-/Cloud-Dienste.
- Paperless-ngx bleibt einziges Dokumentenarchiv, keine Doppelspeicherung von Originaldokumenten.
- Medikamenten-/Diagnose-Historie darf nicht überschrieben werden, nur neue Versionseinträge.
- Keine Commits/Pushes ohne ausdrücklichen Auftrag; jede Datenbankänderung braucht eine Migration, bestehende Migrationen nachträglich nicht mehr ändern sobald produktiv genutzt.
- Eigenes Git-Repo seit HC-00 vorhanden (nicht mehr Teil des Cockpit-Home-Repos).
- Offene Architekturentscheidung (`docs/ENTSCHEIDUNGEN.md` ADR-002): eigenständige Anwendung oder Integration in `[[symptochron]]`.
- Neue Ideen zuerst gegen Erfolgskriterien & Nicht-Ziele prüfen. Passt es nicht: als Backlog-Punkt unter „Offene Fragen" parken, nicht ungefragt umsetzen.

---

## Arbeitsstand (volatil — jede Session aktualisieren)

### Aktueller Stand

- HC-00 (Projektgrundlage) umgesetzt: eigenes Git-Repo, `docs/`-Struktur mit ROADMAP, ARCHITEKTUR, SICHERHEIT, TESTPLAN, RISIKEN, ENTSCHEIDUNGEN angelegt, `PROJEKT.md` nach `docs/` verschoben.
- Technologieentscheidung bewusst noch **nicht** getroffen — sechs offene ADRs in `docs/ENTSCHEIDUNGEN.md` (DB-Wahl, eigenständig vs. SymptoChron-Integration, Auth, Backup-Verschlüsselung, PWA, Frontend/Backend-Trennung).
- Noch kein Code, kein `package.json`; „lokal startbar" (Teil des HC-00-Abnahmekriteriums) ist damit noch offen. Nichts committed.

### Nächster Schritt

ADR-001 (SQLite vs. PostgreSQL) und ADR-002 (eigenständig vs. SymptoChron-Integration) mit Nutzer klären — beide blockieren den Start von HC-01 (Datenbankgrundlage).

### Offene Fragen / Blocker / Backlog

- [ ] ADR-001: SQLite oder PostgreSQL?
- [ ] ADR-002: Eigenständige Anwendung oder Integration in `[[symptochron]]`?
- [ ] ADR-003–006: Auth-Strategie, Backup-Verschlüsselung, PWA-Zeitpunkt, Frontend/Backend-Trennung.
- [ ] HC-00-Commit steht noch aus (nur auf expliziten Auftrag).

### Log (neueste zuerst — max. 10 Einträge à max. 3 Zeilen)

- **2026-07-22** — HC-00 umgesetzt: Repo initialisiert, Doku-Struktur (`docs/`) angelegt, HC-00-Bericht unter `docs/fortschritt/HC-00.md`. Noch nicht committed.
- **2026-07-22** — Projekt ins Cockpit aufgenommen, `_FORTSCHRITT.md` angelegt.

---

## Cockpit-Kurzfassung (wird von `/cockpit` gelesen)

<!-- cockpit:summary -->
- **Status:** 🟢 aktiv
- **Stand:** HC-00 (Projektgrundlage) umgesetzt: eigenes Repo, vollständige Doku-Struktur unter `docs/`. Technologieentscheidung bewusst noch offen (6 ADRs), noch kein Code, noch nicht committed.
- **Nächster Schritt:** ADR-001 (DB-Wahl) und ADR-002 (eigenständig vs. SymptoChron-Integration) mit Nutzer klären.
- **Priorität:** P3
<!-- /cockpit:summary -->

---

## Budgets & Kompaktierung (Pflicht bei jedem Update)

- **Datei gesamt:** max. ~120 Zeilen / ~10 KB. Drüber: sofort kompaktieren, nicht aufschieben.
- **Log:** max. 10 Einträge à max. 3 Zeilen. Überzählige (älteste) Einträge nach `_FORTSCHRITT-ARCHIV.md` im selben Ordner **verschieben** (anlegen falls fehlt, neueste oben) — nie löschen.
- **Aktueller Stand:** beschreibt nur die Gegenwart. Erledigtes und Überholtes raus; die Historie steht im Log bzw. Archiv.
- **Archiv wird nicht mitgelesen:** `_FORTSCHRITT-ARCHIV.md` beim Session-Start ignorieren; nur öffnen, wenn explizit nach Historie gefragt ist.
