# HealthChron — Teststrategie

Übernommen aus `docs/PROJEKT.md` Abschnitte 12 und 15.

## Verbindliche Prüfungen nach jeder Implementierung

Soweit technisch vorhanden, mindestens:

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

## Definition of Done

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

## Fortschrittsbericht-Schema

Jeder Bericht unter `docs/fortschritt/HC-XX.md` folgt diesem Schema:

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

Details: `docs/PROJEKT.md` Abschnitte 12, 15 und 16.
