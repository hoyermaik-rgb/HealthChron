# HealthChron — Architekturentscheidungen

Format pro Entscheidung: Datum, Ausgangslage, betrachtete Optionen, Entscheidung, Begründung, Folgen, spätere Neubewertung. Übernommen aus `docs/PROJEKT.md` Abschnitt 17.

> Stand HC-00: Alle sechs Punkte sind bewusst **noch offen**. Laut Auftrag darf die Technologieentscheidung nicht ungeprüft festgelegt werden — hier wird nur dokumentiert, worüber noch zu entscheiden ist.

## ADR-001 — Datenbank: SQLite oder PostgreSQL

- **Ausgangslage:** Erste Version ist Einzelnutzer, SQLite wäre ausreichend. PostgreSQL wird nötig, sobald Mehrbenutzerfähigkeit, gleichzeitige Schreibzugriffe oder verteilter Betrieb absehbar sind.
- **Optionen:** SQLite / PostgreSQL.
- **Entscheidung:** offen.
- **Neubewertung:** vor HC-01 (Datenbankgrundlage) zu klären.

## ADR-002 — Eigenständige Anwendung oder Integration in SymptoChron

- **Ausgangslage:** `[[symptochron]]` ist bereits eine produktive, private Gesundheits-App der Familie mit eigenem SecureStore/PIN-System. HealthChron könnte darauf aufbauen oder komplett getrennt bleiben.
- **Optionen:** eigenständige Anwendung / Modul-Integration in SymptoChron.
- **Entscheidung:** offen.
- **Neubewertung:** vor HC-00 abgeschlossen bzw. spätestens vor HC-01.

## ADR-003 — Authentifizierungsstrategie

- **Ausgangslage:** Mindestanforderungen aus `SICHERHEIT.md` (Anmeldung, sichere Sessions, CSRF, Brute-Force-Schutz) stehen fest, konkrete Umsetzung (z. B. Session-Cookies vs. Token, eigene Implementierung vs. Library) nicht.
- **Optionen:** noch nicht ausgearbeitet.
- **Entscheidung:** offen.
- **Neubewertung:** vor HC-02 (Authentifizierung und Sicherheit).

## ADR-004 — Backup-Verschlüsselung

- **Ausgangslage:** Backups müssen dauerhaft wiederherstellbar sein, dürfen aber keine unverschlüsselten Gesundheitsdaten außerhalb der eigenen Infrastruktur enthalten.
- **Optionen:** noch nicht ausgearbeitet.
- **Entscheidung:** offen.
- **Neubewertung:** vor HC-10 (Backup und Restore).

## ADR-005 — PWA-Unterstützung

- **Ausgangslage:** PROJEKT.md empfiehlt PWA-Fähigkeit erst nach stabiler Webversion.
- **Optionen:** PWA von Anfang an / erst nach stabiler Webversion.
- **Entscheidung:** offen, tendenziell „erst nach stabiler Webversion" gemäß Empfehlung.
- **Neubewertung:** nach HC-04 (Arztbesuche und Kalender), wenn Kernfunktionen stehen.

## ADR-006 — Trennung von Frontend und Backend

- **Ausgangslage:** Empfehlung sieht getrennte API-Schicht vor (React/Vite-Frontend, Node.js/TS-Backend).
- **Optionen:** monolithische App / getrennte Frontend- und Backend-Deployments.
- **Entscheidung:** offen.
- **Neubewertung:** vor HC-01, sobald Datenbank-Entscheidung (ADR-001) steht.
