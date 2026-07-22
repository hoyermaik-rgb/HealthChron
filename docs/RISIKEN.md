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
