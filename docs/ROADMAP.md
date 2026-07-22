# HealthChron — Roadmap

Übernommen aus `docs/PROJEKT.md` Abschnitt 14. Jede Phase erhält bei Abschluss der jeweiligen Teilaufgaben einen Fortschrittsbericht unter `docs/fortschritt/HC-XX.md`.

## Phase HC-00 — Projektgrundlage (✅ abgeschlossen, 2026-07-22)

- [x] HC-00.1 Repository und Grundstruktur anlegen
- [x] HC-00.2 Dokumentationsstruktur erstellen
- [x] HC-00.3 Technologieentscheidung dokumentieren (als offene Entscheidungen, siehe `ENTSCHEIDUNGEN.md`)
- [x] HC-00.4 Entwicklungs- und Produktionsumgebung definieren (Vorschlag, siehe `ARCHITEKTUR.md`)
- [x] HC-00.5 Sicherheitsgrundregeln festhalten (siehe `SICHERHEIT.md`)
- [x] HC-00.6 Teststrategie festlegen (siehe `TESTPLAN.md`)

**Abnahmekriterium:** Projekt lässt sich lokal starten, Dokumentation ist vorhanden und die grundlegenden Prüfungen laufen. Der Dokumentationsteil ist mit HC-00 erfüllt; „lokal startbar" bezieht sich auf lauffähigen Anwendungscode und ist erst nach den Architekturgrundentscheidungen und erstem Code (ab HC-01) zu erfüllen. Bericht: `docs/fortschritt/HC-00.md`.

## Architekturgrundentscheidungen (✅ abgeschlossen, 2026-07-22)

Nach dem HC-00-Basiscommit (`e79d386`) wurden alle sechs Architekturgrundentscheidungen in `docs/ENTSCHEIDUNGEN.md` verbindlich entschieden (Status „Angenommen"): ADR-001 (SQLite als produktive Datenbank), ADR-002 (eigenständige Anwendung, keine Integration in SymptoChron), ADR-003 (Paperless-ngx als Dokumentensystem), ADR-004 (Betriebsmodell), ADR-005 (Schnittstelle zu Paperless-ngx), ADR-006 (Technologieauswahl: React+TypeScript, Node.js+TypeScript, SQLite über Drizzle ORM + `better-sqlite3`, Drizzle Kit für Migrationen, Vitest, Playwright).

Bericht: `docs/fortschritt/HC-00-ADR.md`.

**Nächster Schritt:** HC-00-ADR committen; anschließend HC-01 — technisches Grundgerüst und Datenbankbasis beginnen.

## Phase HC-01 — Datenbankgrundlage (noch nicht begonnen)

- [ ] HC-01.1 Datenbankschema entwerfen
- [ ] HC-01.2 Migrationen einführen
- [ ] HC-01.3 Ärzte und Einrichtungen modellieren
- [ ] HC-01.4 Arztbesuche modellieren
- [ ] HC-01.5 Fahrten und Kosten modellieren
- [ ] HC-01.6 Medikamente und Historie modellieren
- [ ] HC-01.7 Audit-Log modellieren

**Abnahmekriterium:** Alle Kerndaten können strukturiert gespeichert, gelesen und migriert werden.

## Phase HC-02 — Authentifizierung und Sicherheit

- [ ] HC-02.1 Benutzeranmeldung
- [ ] HC-02.2 sichere Sessions
- [ ] HC-02.3 CSRF-Schutz
- [ ] HC-02.4 Rate Limiting
- [ ] HC-02.5 sichere Konfiguration
- [ ] HC-02.6 Audit-Logging
- [ ] HC-02.7 Logout und Session-Ablauf

**Abnahmekriterium:** Unangemeldete Benutzer erhalten keinen Zugriff auf Gesundheitsdaten.

## Phase HC-03 — Ärzte und Einrichtungen

- [ ] HC-03.1 Ärzte anlegen und bearbeiten
- [ ] HC-03.2 Einrichtungen anlegen und bearbeiten
- [ ] HC-03.3 Fachrichtungen verwalten
- [ ] HC-03.4 Suche und Filter
- [ ] HC-03.5 Archivierung

**Abnahmekriterium:** Ärzte und Einrichtungen können vollständig gepflegt und Arztbesuchen zugeordnet werden.

## Phase HC-04 — Arztbesuche und Kalender

- [ ] HC-04.1 Arztbesuche anlegen
- [ ] HC-04.2 Arztbesuche bearbeiten
- [ ] HC-04.3 Statusverwaltung
- [ ] HC-04.4 Listenansicht
- [ ] HC-04.5 Kalenderansicht
- [ ] HC-04.6 Folgetermine
- [ ] HC-04.7 Besuchsdetails

**Abnahmekriterium:** Geplante und vergangene Arztbesuche sind chronologisch und im Kalender sichtbar.

## Phase HC-05 — Fahrten und Kosten

- [ ] HC-05.1 Fahrtendaten erfassen
- [ ] HC-05.2 tatsächliche Kilometer speichern
- [ ] HC-05.3 Kostenarten verwalten
- [ ] HC-05.4 steuerliche Jahreswerte konfigurieren
- [ ] HC-05.5 Jahresauswertung
- [ ] HC-05.6 CSV-Export
- [ ] HC-05.7 PDF-Export

**Abnahmekriterium:** Für ein Steuerjahr kann eine nachvollziehbare Übersicht aller medizinischen Fahrten und Kosten erstellt werden.

## Phase HC-06 — Medikamentenverwaltung

- [ ] HC-06.1 Medikamente anlegen
- [ ] HC-06.2 Einnahme und Dosierung erfassen
- [ ] HC-06.3 Status verwalten
- [ ] HC-06.4 Historisierung
- [ ] HC-06.5 Arztzuordnung
- [ ] HC-06.6 Medikamentenplan
- [ ] HC-06.7 PDF-Export

**Abnahmekriterium:** Aktuelle und frühere Medikation sind eindeutig und historisch nachvollziehbar.

## Phase HC-07 — Paperless-ngx-Integration

- [ ] HC-07.1 API-Verbindung konfigurieren
- [ ] HC-07.2 Verbindung testen
- [ ] HC-07.3 Dokumente suchen
- [ ] HC-07.4 Dokumentmetadaten anzeigen
- [ ] HC-07.5 Dokumente mit Arztbesuchen verknüpfen
- [ ] HC-07.6 Dokumente in Paperless öffnen
- [ ] HC-07.7 Fehler- und Offline-Verhalten
- [ ] HC-07.8 Berechtigungen und Token-Schutz prüfen

**Abnahmekriterium:** Paperless-Dokumente können gesucht, angezeigt und mit HealthChron-Datensätzen verknüpft werden, ohne sie zu duplizieren.

## Phase HC-08 — Zeitleiste und zentrale Suche

- [ ] HC-08.1 Gesundheitsereignisse zusammenführen
- [ ] HC-08.2 chronologische Zeitleiste
- [ ] HC-08.3 globale Suche
- [ ] HC-08.4 kombinierte Filter
- [ ] HC-08.5 Detailnavigation

**Abnahmekriterium:** Wichtige medizinische Ereignisse und Dokumente sind über eine gemeinsame Chronik auffindbar.

## Phase HC-09 — Exporte und Notfallübersicht

- [ ] HC-09.1 Medikamentenübersicht
- [ ] HC-09.2 Arztbesuchsübersicht
- [ ] HC-09.3 Steuerjahresbericht
- [ ] HC-09.4 Notfallübersicht
- [ ] HC-09.5 PDF-Layout prüfen
- [ ] HC-09.6 CSV-Datenvalidierung

**Abnahmekriterium:** Alle vorgesehenen Berichte können vollständig und verständlich exportiert werden.

## Phase HC-10 — Backup und Restore

- [ ] HC-10.1 Backup-Format definieren
- [ ] HC-10.2 Datenbankbackup
- [ ] HC-10.3 Konfigurationsbackup
- [ ] HC-10.4 Integritätsprüfung
- [ ] HC-10.5 Restore-Vorschau
- [ ] HC-10.6 kontrollierter Restore
- [ ] HC-10.7 Verify und Rollback
- [ ] HC-10.8 Restore-Dokumentation
- [ ] HC-10.9 praktischer Wiederherstellungstest

**Abnahmekriterium:** Ein vollständiges Backup wurde erfolgreich in einer getrennten Testumgebung wiederhergestellt.

## Phase HC-11 — Qualität und Freigabe

- [ ] HC-11.1 Unit-Tests vervollständigen
- [ ] HC-11.2 API-Tests
- [ ] HC-11.3 E2E-Testmatrix
- [ ] HC-11.4 Sicherheitsprüfung
- [ ] HC-11.5 Datenschutzprüfung
- [ ] HC-11.6 Performanceprüfung
- [ ] HC-11.7 mobile Darstellung
- [ ] HC-11.8 Docker-Produktionsbuild
- [ ] HC-11.9 Benutzerabnahme
- [ ] HC-11.10 finale Freigabeentscheidung

**Abnahmekriterium:** Alle kritischen Tests sind bestanden, bekannte Restrisiken sind dokumentiert und die Anwendung ist wiederherstellbar.
