# HealthChron — Risiken

Übernommen aus `docs/PROJEKT.md` Abschnitt 18. Wird laufend gepflegt, neue Risiken werden ergänzt statt bestehende zu überschreiben.

| # | Risiko | Status |
|---|---|---|
| 1 | Verlust sensibler Daten durch fehlerhafte Backup-Strategie | offen |
| 2 | nicht wiederherstellbare Verschlüsselung | offen |
| 3 | versehentliches Überschreiben historischer Medikamentendaten | offen |
| 4 | doppelte oder widersprüchliche Dokumentmetadaten | offen |
| 5 | falsche steuerliche Berechnungen durch fest codierte Werte | offen |
| 6 | ungeschützte Paperless-API-Tokens | offen |
| 7 | Gesundheitsdaten in Logs oder Fehlermeldungen | offen |
| 8 | zu frühe Erweiterung des Projektumfangs | offen |
| 9 | fehlende Datenbankmigrationen | offen |
| 10 | unzureichende Tests vor Produktivbetrieb | offen |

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

Status aller drei Risiken: offen (noch nicht wirksam, da kein Code existiert; werden ab HC-01 relevant).
