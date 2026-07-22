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
