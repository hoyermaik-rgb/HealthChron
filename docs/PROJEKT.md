# Elektronische Krankenakte – Projektbeschreibung

## 1. Projektname

**Arbeitstitel:** HealthChron

Der Projektname ist vorläufig und kann später geändert werden. Bis zu einer endgültigen Entscheidung wird in Dokumentation, Code und Roadmap einheitlich der Name `HealthChron` verwendet.

---

## 2. Projektziel

HealthChron ist eine persönliche, selbst gehostete elektronische Krankenakte für einen einzelnen Benutzer.

Die Anwendung soll medizinische Dokumente, Arztbesuche, Fahrten, Kosten, Medikamente und weitere Gesundheitsinformationen strukturiert, chronologisch, durchsuchbar und sicher verwalten.

Die Anwendung ersetzt keine ärztliche Beratung und trifft keine medizinischen Entscheidungen. Sie dient ausschließlich der persönlichen Dokumentation, Übersicht, Nachvollziehbarkeit und Vorbereitung von Arztbesuchen sowie steuerlichen Auswertungen.

---

## 3. Grundprinzipien

Für das gesamte Projekt gelten folgende verbindliche Grundsätze:

1. **Local First**
   Alle Gesundheitsdaten werden ausschließlich auf eigener Infrastruktur gespeichert.

2. **Keine externen Gesundheitsdaten-Dienste**
   Gesundheitsdaten dürfen nicht ungefragt an externe KI-, OCR-, Analyse- oder Cloud-Dienste übertragen werden.

3. **Paperless-ngx bleibt Dokumentenarchiv**
   Medizinische Originaldokumente werden nicht doppelt in HealthChron gespeichert. HealthChron speichert nur Verweise und Metadaten zu Paperless-Dokumenten.

4. **Strukturierte Daten in eigener Datenbank**
   Arztbesuche, Fahrten, Medikamente, Diagnosen, Kosten, Verknüpfungen und Historien werden in einer eigenen relationalen Datenbank verwaltet.

5. **Nachvollziehbarkeit**
   Änderungen an wichtigen Gesundheitsdaten müssen nachvollziehbar sein. Historische Werte dürfen nicht unbemerkt überschrieben werden.

6. **Keine erfundenen medizinischen Daten**
   Die Anwendung darf keine Diagnosen, Medikamente, Dosierungen, PZN, Wirkstoffe, Laborwerte oder Behandlungsinformationen erfinden oder schätzen.

7. **Keine automatische medizinische Interpretation**
   Die Anwendung darf Daten anzeigen, sortieren und verknüpfen, aber keine eigenständige Diagnose oder Therapieempfehlung abgeben.

8. **Backup und Wiederherstellung gehören zum Kernumfang**
   Ein System ohne getestete Wiederherstellung gilt nicht als fertig.

9. **Dokumentation ist verpflichtend**
   Jeder Entwicklungsschritt wird schriftlich dokumentiert.

10. **Nur Roadmap-Aufgaben werden umgesetzt**
    Neue Ideen außerhalb der Roadmap werden zunächst separat dokumentiert und nicht sofort eingebaut.

---

## 4. Zielgruppe

Primäre Zielgruppe ist eine einzelne Privatperson, die ihre medizinischen Unterlagen dauerhaft selbst verwalten möchte.

Eine spätere Mehrbenutzerfähigkeit ist möglich, gehört aber nicht zum ersten produktiven Umfang.

---

## 5. Hauptfunktionen

### 5.1 Dokumentenverwaltung

Die eigentliche Dokumentenablage erfolgt über Paperless-ngx.

HealthChron muss folgende Funktionen bereitstellen:

- Verbindung mit der Paperless-ngx-API
- Suche nach medizinischen Dokumenten
- Filter nach Datum, Arzt, Einrichtung, Dokumentart und Tags
- Anzeige verknüpfter Dokumente innerhalb eines Arztbesuchs
- Öffnen eines Dokuments in Paperless-ngx
- Verknüpfung mehrerer Dokumente mit einem Arztbesuch
- Entfernen einer Verknüpfung ohne Löschen des Originaldokuments
- chronologische Dokumentenansicht
- Anzeige wichtiger Metadaten

HealthChron darf Paperless-Dokumente standardmäßig nicht löschen.

### 5.2 Arzt- und Einrichtungsverwaltung

Verwaltet werden:

- Ärzte
- Praxen
- Kliniken
- Apotheken
- Therapieeinrichtungen
- Labore
- sonstige medizinische Einrichtungen

Mögliche Datenfelder:

- Name
- Fachrichtung
- Einrichtung
- Anschrift
- Telefonnummer
- E-Mail
- Website
- Notizen
- aktiv oder archiviert

### 5.3 Arztbesuche und Termine

Jeder Arztbesuch wird als eigener Datensatz gespeichert.

Pflicht- oder Kernfelder:

- Datum
- Uhrzeit
- Arzt oder Einrichtung
- Terminart
- Besuchsgrund
- Status
- Notizen

Optionale Felder:

- Diagnose
- Behandlung
- Untersuchung
- Empfehlungen
- Folgetermin
- verknüpfte Dokumente
- verknüpfte Medikamente
- Kosten
- Fahrt

Mögliche Statuswerte:

- geplant
- wahrgenommen
- abgesagt
- verschoben
- nicht erschienen

### 5.4 Kalenderansicht

Die Kalenderansicht basiert auf den Datensätzen der Arztbesuche.

Sie ist keine getrennte Datenquelle.

Benötigte Ansichten:

- Monat
- Woche
- Liste
- kommende Termine
- vergangene Termine

Zusätzlich sollen Erinnerungsinformationen vorbereitet werden können. Externe Benachrichtigungen gehören erst in eine spätere Ausbaustufe.

### 5.5 Fahrten und steuerlich relevante Kosten

Zu jedem Arztbesuch kann eine Fahrt gespeichert werden.

Datenfelder:

- Ausgangsort
- Zielort
- Verkehrsmittel
- einfache Entfernung in Kilometern
- tatsächlich gefahrene Gesamtkilometer
- Anzahl der Fahrten
- Parkkosten
- Mautkosten
- Ticketkosten
- Taxi- oder sonstige Fahrtkosten
- Begleitperson
- medizinischer Anlass
- Steuerjahr
- Notizen

Wichtige Regel:

Der steuerliche Kilometersatz wird nicht fest im Code hinterlegt. Er wird als konfigurierbarer Jahreswert gespeichert.

Berechnete Werte müssen immer als Berechnung erkennbar sein. Manuell eingetragene Werte dürfen nicht ohne Bestätigung überschrieben werden.

### 5.6 Medizinische Kosten

Zusätzlich zu Fahrtkosten sollen weitere Kosten erfasst werden können:

- Rezeptgebühren
- Zuzahlungen
- Medikamente
- Hilfsmittel
- Behandlungen
- Therapien
- Krankenhauskosten
- Parkkosten
- Fahrtkosten
- sonstige medizinische Ausgaben

Jeder Kostenposten kann mit einem Arztbesuch und einem Paperless-Dokument verbunden werden.

### 5.7 Medikamentenverwaltung

Die Medikamentenliste muss historisiert sein.

Mögliche Datenfelder:

- Handelsname
- Wirkstoff
- Stärke
- Darreichungsform
- Hersteller
- PZN, nur wenn verifiziert vorhanden
- Einnahmehinweis
- Dosierung
- Einnahmezeiten
- Beginn
- Ende
- dauerhaft
- verschreibender Arzt
- Grund der Einnahme
- Status
- Notizen

Mögliche Statuswerte:

- aktiv
- pausiert
- abgesetzt
- nur bei Bedarf
- abgeschlossen

Änderungen an Dosierung, Status oder Zeitraum werden als neue Historieneinträge gespeichert.

Vorherige Werte dürfen nicht einfach überschrieben werden.

### 5.8 Chronologische Gesundheitszeitleiste

Die Zeitleiste führt verschiedene Ereignisse zusammen:

- Arztbesuche
- Dokumente
- Medikamentenbeginn
- Dosisänderungen
- Medikamentenende
- Diagnosen
- Untersuchungen
- Krankenhausaufenthalte
- Impfungen
- Kosten
- weitere relevante Ereignisse

Die Zeitleiste ist eine Ansicht auf bestehende Daten und keine eigene unkontrollierte Kopie.

### 5.9 Suche und Filter

Die Anwendung benötigt eine zentrale Suche.

Durchsuchbare Bereiche:

- Arztbesuche
- Ärzte
- Einrichtungen
- Medikamente
- Diagnosen
- Notizen
- Kosten
- Dokumentmetadaten
- Paperless-Volltextsuche

Filter:

- Zeitraum
- Arzt
- Fachrichtung
- Einrichtung
- Dokumentart
- Medikament
- Status
- Steuerjahr
- Kostenart

### 5.10 Export

Mindestens folgende Exporte sind vorgesehen:

- PDF-Zusammenfassung der aktuellen Medikamente
- PDF- oder CSV-Auswertung der Arztfahrten
- PDF- oder CSV-Auswertung medizinischer Kosten
- Jahresübersicht für die Steuererklärung
- Arztbesuchsübersicht
- Notfallübersicht

Exporte müssen klar als persönliche Dokumentation gekennzeichnet sein.

---

## 6. Nicht-Ziele der ersten Version

Folgende Funktionen gehören ausdrücklich nicht zur ersten produktiven Version:

- automatische Diagnosen
- Therapieempfehlungen
- automatische Änderung von Medikamenten
- Kommunikation mit Arztpraxen
- direkte Anbindung an die elektronische Patientenakte von Krankenkassen
- Rezeptbestellungen
- medizinische Chatbots
- öffentliche Freigabelinks
- Mehrmandantenbetrieb
- Familienkonten
- automatische GPS-Aufzeichnung
- automatische Abrechnung mit Versicherungen
- ungeprüfte KI-Auswertung medizinischer Dokumente

Diese Punkte können später separat bewertet werden.

---

## 7. Technische Zielarchitektur

### 7.1 Komponenten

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

### 7.2 Datenbank

Für die erste Einzelnutzerversion kann SQLite verwendet werden.

PostgreSQL ist vorzuziehen, wenn:

- mehrere Benutzer unterstützt werden
- mehrere gleichzeitige Schreibzugriffe erwartet werden
- die Anwendung später erweitert oder verteilt betrieben wird

Die Entscheidung wird in einem eigenen Architekturentscheid dokumentiert.

### 7.3 Frontend

Empfohlen:

- React
- TypeScript
- Vite
- responsive Weboberfläche
- PWA-Fähigkeit erst nach stabiler Webversion

### 7.4 Backend

Empfohlen:

- Node.js
- TypeScript
- klar getrennte API-Schicht
- Datenbankmigrationen
- zentrale Validierung
- strukturierte Fehlerbehandlung
- Audit-Logging

Eine alternative Backend-Technologie ist zulässig, muss aber vor Umsetzung schriftlich begründet werden.

### 7.5 Paperless-Anbindung

Die Verbindung erfolgt über die offizielle Paperless-ngx-API.

Zugangsdaten:

- niemals im Quellcode
- niemals in Git
- ausschließlich über Umgebungsvariablen oder Secret-Dateien

Die Anwendung speichert nur:

- Paperless-Dokument-ID
- optionale lokale Metadaten
- Zuordnung zum HealthChron-Datensatz

---

## 8. Vorgeschlagenes Datenmodell

### 8.1 Tabellen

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

### 8.2 Wichtige Beziehungen

- Ein Arzt kann mehreren Einrichtungen zugeordnet sein.
- Ein Arztbesuch gehört zu einem Arzt oder einer Einrichtung.
- Ein Arztbesuch kann mehrere Dokumente besitzen.
- Ein Dokument kann mit mehreren Datensätzen verknüpft sein.
- Ein Arztbesuch kann eine oder mehrere Kostenpositionen besitzen.
- Ein Arztbesuch kann eine Fahrt besitzen.
- Ein Medikament besitzt mehrere Versionen.
- Eine Diagnose kann mehreren Arztbesuchen zugeordnet sein.

### 8.3 Löschregeln

- Medizinische Kerndaten werden grundsätzlich archiviert statt sofort gelöscht.
- Hard Delete ist nur für eindeutig fehlerhafte oder leere Datensätze vorgesehen.
- Löschvorgänge müssen protokolliert werden.
- Paperless-Originaldokumente werden durch HealthChron nicht automatisch gelöscht.

---

## 9. Sicherheitsanforderungen

### 9.1 Authentifizierung

Mindestens erforderlich:

- Benutzeranmeldung
- sichere Passwortspeicherung
- Session-Timeout
- Schutz vor Brute Force
- CSRF-Schutz bei Cookie-Sessions
- sichere Cookies
- Logout auf allen Geräten

Später möglich:

- Zwei-Faktor-Authentifizierung
- Passkeys

### 9.2 Transportverschlüsselung

- Produktion ausschließlich über HTTPS
- keine sensiblen Daten in URL-Parametern
- keine Tokens in Logs

### 9.3 Datenspeicherung

- keine geheimen Werte im Repository
- keine Klartext-Passwörter
- keine sensiblen Daten in Browser-LocalStorage, sofern vermeidbar
- keine geräteabhängigen Schlüssel, die Backups unbrauchbar machen
- Schlüssel und Backups müssen dauerhaft wiederherstellbar sein

### 9.4 Protokollierung

Audit-Einträge sollen mindestens enthalten:

- Zeitpunkt
- Benutzer
- Aktion
- betroffener Datensatz
- Ergebnis
- optionale Begründung

Gesundheitsdaten selbst dürfen nicht unnötig in technische Logs geschrieben werden.

### 9.5 Datenschutz

- keine externen Tracker
- keine Werbung
- keine Telemetrie ohne ausdrückliche Aktivierung
- keine Übertragung medizinischer Inhalte an Dritte
- Datenexport und vollständige Löschung müssen grundsätzlich möglich sein

---

## 10. Backup- und Restore-Konzept

Ein produktiver Stand ist erst erreicht, wenn Backup und Restore praktisch getestet wurden.

### 10.1 Zu sichernde Bestandteile

- HealthChron-Datenbank
- Konfiguration
- Schlüssel und Secrets außerhalb des Backups oder separat geschützt
- Paperless-Datenbank
- Paperless-Dokumente
- Paperless-Mediendateien
- Versionsinformationen

### 10.2 Anforderungen

- versioniertes Backup-Format
- Integritätsprüfung
- Backup-Historie
- verständliche Fehlermeldungen
- Wiederherstellung in Testumgebung
- dokumentierter Restore-Ablauf
- regelmäßige Restore-Tests
- kein Überschreiben produktiver Daten ohne Bestätigung

### 10.3 Mindeststrategie

- tägliches lokales Backup
- zusätzlich verschlüsseltes externes Backup
- mindestens eine räumlich getrennte Kopie
- definierte Aufbewahrungsfristen

---

## 11. Entwicklungsregeln für Claude Code

Claude Code muss sich bei jeder Aufgabe an folgende Regeln halten:

1. Vor jeder Änderung zuerst relevante Dateien lesen.
2. Keine vorhandenen Funktionen ohne Begründung entfernen.
3. Keine neuen Abhängigkeiten ohne Prüfung einführen.
4. Keine Secrets oder Zugangsdaten in Dateien schreiben.
5. Keine Datenbankänderung ohne Migration.
6. Keine Migration nachträglich verändern, wenn sie bereits produktiv verwendet wurde.
7. Jede neue Funktion benötigt Tests.
8. Jede Änderung muss lint-, test- und buildfähig sein.
9. Bestehende uncommitted Änderungen dürfen nicht überschrieben werden.
10. Keine Commits oder Pushes ohne ausdrücklichen Auftrag.
11. Keine medizinischen Beispieldaten als echte Benutzerdaten behandeln.
12. Keine erfundenen medizinischen Informationen erzeugen.
13. Keine Aufgaben außerhalb der Roadmap eigenmächtig umsetzen.
14. Offene Risiken und Restarbeiten klar dokumentieren.
15. Nach jedem Arbeitsschritt die Projektdokumentation aktualisieren.

---

## 12. Verbindliche Prüfungen nach jeder Implementierung

Soweit technisch vorhanden, müssen mindestens ausgeführt werden:

```bash
npm run lint
npm test
npm run build
git diff --check
git status --short
```

Zusätzlich je nach Änderung:

- Datenbankmigration in leerer Datenbank testen
- Migration gegen bestehende Testdatenbank testen
- API-Tests
- UI-Komponententests
- E2E-Test
- Docker-Build
- Backup-/Restore-Test
- Sicherheitsprüfung

Fehlgeschlagene Prüfungen dürfen nicht verschwiegen werden.

---

## 13. Dokumentationsstruktur

Empfohlene Struktur:

```text
docs/
├── PROJEKT.md
├── ROADMAP.md
├── CHANGELOG.md
├── ARCHITEKTUR.md
├── DATENMODELL.md
├── SICHERHEIT.md
├── BACKUP_RESTORE.md
├── PAPERLESS_INTEGRATION.md
├── TESTPLAN.md
├── RISIKEN.md
├── ENTSCHEIDUNGEN.md
└── fortschritt/
    ├── HC-01.md
    ├── HC-02.md
    └── ...
```

Jede abgeschlossene Roadmap-Aufgabe erhält einen eigenen Fortschrittsbericht.

---

## 14. Roadmap

### Phase HC-00 – Projektgrundlage

- HC-00.1 Repository und Grundstruktur anlegen
- HC-00.2 Dokumentationsstruktur erstellen
- HC-00.3 Technologieentscheidung dokumentieren
- HC-00.4 Entwicklungs- und Produktionsumgebung definieren
- HC-00.5 Sicherheitsgrundregeln festhalten
- HC-00.6 Teststrategie festlegen

**Abnahmekriterium:**
Projekt lässt sich lokal starten, Dokumentation ist vorhanden und die grundlegenden Prüfungen laufen.

### Phase HC-01 – Datenbankgrundlage

- HC-01.1 Datenbankschema entwerfen
- HC-01.2 Migrationen einführen
- HC-01.3 Ärzte und Einrichtungen modellieren
- HC-01.4 Arztbesuche modellieren
- HC-01.5 Fahrten und Kosten modellieren
- HC-01.6 Medikamente und Historie modellieren
- HC-01.7 Audit-Log modellieren

**Abnahmekriterium:**
Alle Kerndaten können strukturiert gespeichert, gelesen und migriert werden.

### Phase HC-02 – Authentifizierung und Sicherheit

- HC-02.1 Benutzeranmeldung
- HC-02.2 sichere Sessions
- HC-02.3 CSRF-Schutz
- HC-02.4 Rate Limiting
- HC-02.5 sichere Konfiguration
- HC-02.6 Audit-Logging
- HC-02.7 Logout und Session-Ablauf

**Abnahmekriterium:**
Unangemeldete Benutzer erhalten keinen Zugriff auf Gesundheitsdaten.

### Phase HC-03 – Ärzte und Einrichtungen

- HC-03.1 Ärzte anlegen und bearbeiten
- HC-03.2 Einrichtungen anlegen und bearbeiten
- HC-03.3 Fachrichtungen verwalten
- HC-03.4 Suche und Filter
- HC-03.5 Archivierung

**Abnahmekriterium:**
Ärzte und Einrichtungen können vollständig gepflegt und Arztbesuchen zugeordnet werden.

### Phase HC-04 – Arztbesuche und Kalender

- HC-04.1 Arztbesuche anlegen
- HC-04.2 Arztbesuche bearbeiten
- HC-04.3 Statusverwaltung
- HC-04.4 Listenansicht
- HC-04.5 Kalenderansicht
- HC-04.6 Folgetermine
- HC-04.7 Besuchsdetails

**Abnahmekriterium:**
Geplante und vergangene Arztbesuche sind chronologisch und im Kalender sichtbar.

### Phase HC-05 – Fahrten und Kosten

- HC-05.1 Fahrtendaten erfassen
- HC-05.2 tatsächliche Kilometer speichern
- HC-05.3 Kostenarten verwalten
- HC-05.4 steuerliche Jahreswerte konfigurieren
- HC-05.5 Jahresauswertung
- HC-05.6 CSV-Export
- HC-05.7 PDF-Export

**Abnahmekriterium:**
Für ein Steuerjahr kann eine nachvollziehbare Übersicht aller medizinischen Fahrten und Kosten erstellt werden.

### Phase HC-06 – Medikamentenverwaltung

- HC-06.1 Medikamente anlegen
- HC-06.2 Einnahme und Dosierung erfassen
- HC-06.3 Status verwalten
- HC-06.4 Historisierung
- HC-06.5 Arztzuordnung
- HC-06.6 Medikamentenplan
- HC-06.7 PDF-Export

**Abnahmekriterium:**
Aktuelle und frühere Medikation sind eindeutig und historisch nachvollziehbar.

### Phase HC-07 – Paperless-ngx-Integration

- HC-07.1 API-Verbindung konfigurieren
- HC-07.2 Verbindung testen
- HC-07.3 Dokumente suchen
- HC-07.4 Dokumentmetadaten anzeigen
- HC-07.5 Dokumente mit Arztbesuchen verknüpfen
- HC-07.6 Dokumente in Paperless öffnen
- HC-07.7 Fehler- und Offline-Verhalten
- HC-07.8 Berechtigungen und Token-Schutz prüfen

**Abnahmekriterium:**
Paperless-Dokumente können gesucht, angezeigt und mit HealthChron-Datensätzen verknüpft werden, ohne sie zu duplizieren.

### Phase HC-08 – Zeitleiste und zentrale Suche

- HC-08.1 Gesundheitsereignisse zusammenführen
- HC-08.2 chronologische Zeitleiste
- HC-08.3 globale Suche
- HC-08.4 kombinierte Filter
- HC-08.5 Detailnavigation

**Abnahmekriterium:**
Wichtige medizinische Ereignisse und Dokumente sind über eine gemeinsame Chronik auffindbar.

### Phase HC-09 – Exporte und Notfallübersicht

- HC-09.1 Medikamentenübersicht
- HC-09.2 Arztbesuchsübersicht
- HC-09.3 Steuerjahresbericht
- HC-09.4 Notfallübersicht
- HC-09.5 PDF-Layout prüfen
- HC-09.6 CSV-Datenvalidierung

**Abnahmekriterium:**
Alle vorgesehenen Berichte können vollständig und verständlich exportiert werden.

### Phase HC-10 – Backup und Restore

- HC-10.1 Backup-Format definieren
- HC-10.2 Datenbankbackup
- HC-10.3 Konfigurationsbackup
- HC-10.4 Integritätsprüfung
- HC-10.5 Restore-Vorschau
- HC-10.6 kontrollierter Restore
- HC-10.7 Verify und Rollback
- HC-10.8 Restore-Dokumentation
- HC-10.9 praktischer Wiederherstellungstest

**Abnahmekriterium:**
Ein vollständiges Backup wurde erfolgreich in einer getrennten Testumgebung wiederhergestellt.

### Phase HC-11 – Qualität und Freigabe

- HC-11.1 Unit-Tests vervollständigen
- HC-11.2 API-Tests
- HC-11.3 E2E-Testmatrix
- HC-11.4 Sicherheitsprüfung
- HC-11.5 Datenschutzprüfung
- HC-11.6 Performanceprüfung
- HC-11.7 mobile Darstellung
- HC-11.8 Docker-Produktionsbuild
- HC-11.9 Benutzerabnahme
- HC-11.10 finale Freigabeentscheidung

**Abnahmekriterium:**
Alle kritischen Tests sind bestanden, bekannte Restrisiken sind dokumentiert und die Anwendung ist wiederherstellbar.

---

## 15. Definition of Done

Eine Aufgabe gilt nur dann als abgeschlossen, wenn:

- die Funktion umgesetzt ist
- die Anforderungen erfüllt sind
- Tests vorhanden und erfolgreich sind
- Lint erfolgreich ist
- Build erfolgreich ist
- Migrationen geprüft wurden
- Sicherheitsauswirkungen bewertet wurden
- Dokumentation aktualisiert wurde
- offene Restrisiken dokumentiert wurden
- keine unbeabsichtigten Dateien verändert wurden
- der Fortschrittsbericht erstellt wurde

Eine bloße Implementierung ohne Tests und Dokumentation gilt nicht als abgeschlossen.

---

## 16. Fortschrittsbericht pro Aufgabe

Jeder Bericht soll folgendes Schema verwenden:

```markdown
# HC-XX.X – Titel

## Status

Abgeschlossen / Teilweise abgeschlossen / Blockiert

## Ziel

## Umgesetzte Änderungen

## Geänderte Dateien

## Datenbankänderungen

## Sicherheitsbewertung

## Tests und Verifikation

## Ergebnis

## Offene Punkte

## Restrisiken

## Commit-Status

Nicht committed / committed / gepusht
```

---

## 17. Architekturentscheidungen

Wichtige Entscheidungen werden in `docs/ENTSCHEIDUNGEN.md` dokumentiert.

Für jede Entscheidung müssen mindestens festgehalten werden:

- Datum
- Ausgangslage
- betrachtete Optionen
- Entscheidung
- Begründung
- Folgen
- spätere Neubewertung

Erste offene Entscheidungen:

- SQLite oder PostgreSQL
- eigenständige Anwendung oder Integration in SymptoChron
- genaue Authentifizierungsstrategie
- Backup-Verschlüsselung
- PWA-Unterstützung
- Trennung von Frontend und Backend

---

## 18. Risiken

Aktuell bekannte Projektrisiken:

1. Verlust sensibler Daten durch fehlerhafte Backup-Strategie
2. nicht wiederherstellbare Verschlüsselung
3. versehentliches Überschreiben historischer Medikamentendaten
4. doppelte oder widersprüchliche Dokumentmetadaten
5. falsche steuerliche Berechnungen durch fest codierte Werte
6. ungeschützte Paperless-API-Tokens
7. Gesundheitsdaten in Logs oder Fehlermeldungen
8. zu frühe Erweiterung des Projektumfangs
9. fehlende Datenbankmigrationen
10. unzureichende Tests vor Produktivbetrieb

Alle Risiken werden in `docs/RISIKEN.md` laufend gepflegt.

---

## 19. Erste Aufgabe für Claude Code

Claude Code soll zunächst ausschließlich **HC-00 – Projektgrundlage** umsetzen.

Konkreter Auftrag:

1. Aktuellen Workspace prüfen.
2. Bestehende Dateien und uncommitted Änderungen dokumentieren.
3. Eine geeignete Projektstruktur vorschlagen.
4. Dokumentationsordner anlegen.
5. `PROJEKT.md`, `ROADMAP.md`, `ARCHITEKTUR.md`, `SICHERHEIT.md`, `TESTPLAN.md`, `RISIKEN.md` und `ENTSCHEIDUNGEN.md` vorbereiten.
6. Technologieentscheidung noch nicht ungeprüft festlegen.
7. Keine Produktivfunktion implementieren.
8. Keine Commits oder Pushes durchführen.
9. Abschließend einen Bericht für HC-00 erstellen.

---

## 20. Projektstatus

**Aktueller Stand:** Projektdefinition erstellt
**Aktive Phase:** HC-00 – Projektgrundlage
**Produktivstatus:** Nicht produktiv
**Datenmigration:** Noch nicht begonnen
**Paperless-Integration:** Noch nicht begonnen
**Backup/Restore:** Noch nicht umgesetzt

---

## 21. Verbindlicher Hinweis

HealthChron verarbeitet hochsensible Gesundheitsdaten.

Schnelle Umsetzung darf niemals Vorrang vor Datenschutz, Wiederherstellbarkeit, Nachvollziehbarkeit und Datenintegrität haben.
