# HealthChron — Architektur

> Stand HC-00: Dies ist der **Vorschlag** aus `docs/PROJEKT.md` Abschnitt 7/8. Die konkrete Technologieentscheidung ist noch **nicht** getroffen, siehe `docs/ENTSCHEIDUNGEN.md`. Nichts hiervon ist bereits implementiert.

## Komponenten (Zielbild)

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

## Datenbank

- Für die erste Einzelnutzerversion kommt SQLite in Frage.
- PostgreSQL ist vorzuziehen, sobald mehrere Benutzer, gleichzeitige Schreibzugriffe oder eine verteilte Erweiterung absehbar sind.
- Konkrete Entscheidung: offen, siehe `ENTSCHEIDUNGEN.md`.

## Frontend (empfohlen, nicht final)

- React, TypeScript, Vite
- responsive Weboberfläche
- PWA-Fähigkeit erst nach stabiler Webversion

## Backend (empfohlen, nicht final)

- Node.js, TypeScript
- klar getrennte API-Schicht
- Datenbankmigrationen
- zentrale Validierung
- strukturierte Fehlerbehandlung
- Audit-Logging
- Eine alternative Backend-Technologie ist zulässig, muss aber vor Umsetzung schriftlich begründet werden (`ENTSCHEIDUNGEN.md`).

## Paperless-ngx-Anbindung

- Verbindung ausschließlich über die offizielle Paperless-ngx-API.
- Zugangsdaten niemals im Quellcode oder in Git, ausschließlich über Umgebungsvariablen oder Secret-Dateien.
- HealthChron speichert nur: Paperless-Dokument-ID, optionale lokale Metadaten, Zuordnung zum HealthChron-Datensatz. Keine Dokument-Duplizierung.

## Vorgeschlagenes Datenmodell (Tabellen)

```text
users
doctors
medical_facilities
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
settings
tax_rates
audit_log
backup_history
schema_migrations
```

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
