# HealthChron — Risiken

Übernommen aus `docs/PROJEKT.md` Abschnitt 18. Wird laufend gepflegt, neue Risiken werden ergänzt statt bestehende zu überschreiben.

| #   | Risiko                                                       | Status |
| --- | ------------------------------------------------------------ | ------ |
| 1   | Verlust sensibler Daten durch fehlerhafte Backup-Strategie   | offen  |
| 2   | nicht wiederherstellbare Verschlüsselung                     | offen  |
| 3   | versehentliches Überschreiben historischer Medikamentendaten | offen  |
| 4   | doppelte oder widersprüchliche Dokumentmetadaten             | offen  |
| 5   | falsche steuerliche Berechnungen durch fest codierte Werte   | offen  |
| 6   | ungeschützte Paperless-API-Tokens                            | offen  |
| 7   | Gesundheitsdaten in Logs oder Fehlermeldungen                | offen  |
| 8   | zu frühe Erweiterung des Projektumfangs                      | offen  |
| 9   | fehlende Datenbankmigrationen                                | offen  |
| 10  | unzureichende Tests vor Produktivbetrieb                     | offen  |

Keines dieser Risiken ist mit HC-00 bereits adressiert — es existiert noch kein Code, an dem sie greifen könnten. Sie werden ab HC-01 (Datenbankgrundlage) relevant.

## Ergänzte Risiken nach ADR-006 (Technologieauswahl)

### 11. Gleichzeitige SQLite-Schreibzugriffe

**Risiko:** SQLite erlaubt nur einen gleichzeitigen Schreibvorgang.

**Bewertung:** Für den Einzelnutzerbetrieb niedrig, bei Hintergrundprozessen und Importen dennoch relevant.

**Maßnahmen:**

- kurze Transaktionen
- zentraler Schreibzugriff
- konfigurierter Busy-Timeout
- keine langen Netzwerkzugriffe innerhalb einer Datenbanktransaktion
- automatisierte Konflikttests

### 12. Native Abhängigkeit von better-sqlite3

**Risiko:** `better-sqlite3` verwendet native Binärbestandteile und muss zur Node.js-Version und Zielplattform passen.

**Maßnahmen:**

- unterstützte Node.js-LTS-Version verbindlich festlegen
- Installation und Build im Docker-/Zielsystem testen
- Abhängigkeiten versionieren
- Release-Build reproduzierbar prüfen

### 13. Fehlerhafte Migrationen

**Risiko:** Eine fehlerhafte Migration kann strukturierte Gesundheitsdaten beschädigen oder unzugänglich machen.

**Maßnahmen:**

- Migrationstest auf einer Datenbankkopie
- automatischer Snapshot vor destruktiven Migrationen
- Migrationshistorie
- Verify-Schritt
- dokumentierter Rückfall
- niemals bereits angewendete Migrationen nachträglich ändern

Status aller drei Risiken: offen. Seit HC-01 wirksam (Code, Migrationen und `better-sqlite3`-Abhängigkeit existieren jetzt); Maßnahmen (kurze Transaktionen, zentraler Schreibzugriff, Busy-Timeout, Migrationstests) sind bereits umgesetzt bzw. automatisiert getestet, siehe `docs/fortschritt/HC-01.md`.

## Ergänzte Risiken nach HC-01 (Technisches Fundament)

### 14. Bekannte Sicherheitslücken in Dev-Tooling (esbuild/Vite/Vitest)

**Risiko:** `npm audit` meldet Advisories in esbuild (moderate) sowie darauf aufbauend in Vite/Vitest (bis hin zu "high"/"critical" für lokale Dev-/UI-Server-Szenarien: Pfad-Traversal in optimierten Deps, beliebiges Dateilesen über die Vitest-UI). Betroffen sind ausschließlich lokale Entwicklungswerkzeuge (`vite dev`, `vitest --ui`), nicht der Produktions-Build oder das Docker-Image — `npm prune --omit=dev` entfernt diese Pakete vor dem Laufzeit-Image vollständig (siehe `Dockerfile`, dort `npm audit` nach Prune: 0 Vulnerabilities).

**Bewertung:** Gering für den Produktivbetrieb (nicht im Image enthalten), moderat für lokale Entwicklung, falls der Dev-Server auf einem Rechner mit gleichzeitig geöffneten, nicht vertrauenswürdigen Webseiten läuft.

**Maßnahmen:**

- Kein Fix in HC-01: die verfügbaren Fixes erfordern Major-Upgrades (Vite 8, Vitest 3) mit potenziell breaking changes, die außerhalb des HC-01-Umfangs geprüft werden müssten.
- `npm audit` regelmäßig erneut prüfen; Upgrade als eigene Aufgabe einplanen, sobald die Vite-8-/Vitest-3-Migration bewertet ist.
- Dev-Server nicht auf öffentlich erreichbaren Schnittstellen exponieren, `vitest --ui` nicht dauerhaft offen lassen.

**Status:** offen (akzeptiertes, dokumentiertes Restrisiko für die lokale Entwicklungsumgebung; Produktions-Image nicht betroffen).

## Ergänzte Risiken nach HC-02-Spezifikation (Medizinische Stammdaten)

Diese vier Risiken betreffen die spätere Implementierung (ab HC-02.2). Grundlage: `docs/specs/Stammdaten.md`.

### 15. Verfälschung historischer Daten durch Stammdatenänderung

**Risiko:** Eine Praxis zieht um oder ändert die Adresse. Frühere Arztbesuche dürfen nicht nachträglich so erscheinen, als hätten sie am neuen Standort stattgefunden.

**Maßnahmen (für spätere Umsetzung, insbesondere HC-05):**

- historischer Snapshot am Arztbesuch
- versionierte Adresszuordnung
- gültigkeitsbasierte Beziehungen (analog zu `doctor_facility_assignments.valid_from`/`valid_until`)

**Status:** offen. In HC-02 selbst nicht wirksam, da noch keine Arztbesuche existieren; muss vor HC-05 entschieden sein.

### 16. Dubletten und fehlerhafte Zusammenführung

**Risiko:** Doppelte Ärzte oder Einrichtungen führen zu getrennten Dokumenthistorien, falschen Zuordnungen oder Datenverlust bei einer fehlerhaften Zusammenführung.

**Maßnahmen:**

- nur Hinweise, keine automatische Zusammenführung
- Nutzerbestätigung erforderlich
- transaktionale Zusammenführung (siehe ADR-006, Transaktionsregeln)
- Audit und Vorprüfung vor jeder Zusammenführung

**Status:** offen. Seit HC-02.2 wie vorgesehen umgesetzt: `doctors`/`medical_facilities` haben bewusst keine Unique-Constraint auf Namen (Dubletten sind auf Schemaebene möglich, siehe `backend/src/database/schema/doctors.ts`/`medicalFacilities.ts`), Hinweis-/Merge-Funktion selbst ist weiterhin nicht Teil von HC-02.

### 17. Unstrukturierte Freitextfelder

**Risiko:** Freitext (`notes` an `doctors`/`medical_facilities`) kann versehentlich Diagnosen, sensible Notizen oder unprüfbare Daten enthalten, obwohl diese Tabellen bewusst keine Gesundheitsdaten führen sollen.

**Maßnahmen:**

- Freitext auf kurze organisatorische Hinweise begrenzen (fachlich, nicht technisch durchsetzbar)
- klare Feldzwecke in der Spezifikation dokumentiert
- keine Freitexte in Standardlogs
- später begrenzte Feldlängen bei der Migration

**Status:** offen, akzeptiertes Restrisiko — vollständig technisch nicht durchsetzbar, da Freitext naturgemäß beliebigen Inhalt zulässt. In der HC-02.2-Migration bewusst **keine** Längenbegrenzung für `notes` ergänzt: der Auftrag zu HC-02.2 nannte keinen konkreten Grenzwert, ein frei erfundener Wert wäre eine unbegründete Einschränkung gewesen. Bleibt offen für eine spätere, bewusst begründete Entscheidung.

### 18. Unklare Arzt-Einrichtungs-Historie

**Risiko:** Wechsel der Einrichtung und parallele Tätigkeiten an mehreren Einrichtungen werden falsch dargestellt, wenn Zuordnungszeiträume sich unbemerkt überschneiden oder mehrfach als primär markiert sind.

**Maßnahmen:**

- gültigkeitsbasierte Zuordnungen (`valid_from`/`valid_until`)
- mehrere parallele Einträge ausdrücklich zulässig
- Primärkennzeichnung (`is_primary`) mit Eindeutigkeitsregel
- Überschneidungsvalidierung (Anwendungslogik, siehe „Offene Fragen" in `docs/specs/Stammdaten.md`)

**Status:** teilweise adressiert seit HC-02.2. Primärkennzeichnung ist jetzt als Datenbank-Constraint umgesetzt (partieller Unique-Index `doctor_facility_assignments_one_active_primary_idx`, höchstens eine aktive primäre Zuordnung je Arzt) und automatisiert getestet. Die Überschneidungsvalidierung zeitlich überlappender, nicht-primärer Zuordnungen bleibt offen — SQLite kann Bereichsüberlappungen nicht als einfache Constraint abbilden, das ist weiterhin Anwendungslogik für HC-02.4/HC-04.
