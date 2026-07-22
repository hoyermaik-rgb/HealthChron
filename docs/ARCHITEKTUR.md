# HealthChron — Architektur

> Stand nach ADR-006 (`docs/ENTSCHEIDUNGEN.md`): Die Technologieauswahl ist verbindlich entschieden (React+TypeScript, Node.js+TypeScript, SQLite über Drizzle ORM + `better-sqlite3`, Vitest, Playwright). Es existiert weiterhin **kein** Produktivcode und kein `package.json` — die Umsetzung beginnt erst mit HC-01.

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
