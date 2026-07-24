# HealthChron — Sicherheitsgrundregeln

Übernommen aus `docs/PROJEKT.md` Abschnitte 3 und 9. Gilt für das gesamte Projekt ab HC-00, unabhängig von der konkreten Technologiewahl.

## Grundprinzipien

1. **Local First** — alle Gesundheitsdaten ausschließlich auf eigener Infrastruktur.
2. **Keine externen Gesundheitsdaten-Dienste** — keine ungefragte Übertragung an externe KI-, OCR-, Analyse- oder Cloud-Dienste.
3. **Paperless-ngx bleibt Dokumentenarchiv** — keine doppelte Speicherung von Originaldokumenten.
4. **Strukturierte Daten in eigener Datenbank** — Arztbesuche, Fahrten, Medikamente, Diagnosen, Kosten in relationaler DB.
5. **Nachvollziehbarkeit** — Änderungen an wichtigen Gesundheitsdaten müssen nachvollziehbar sein, kein unbemerktes Überschreiben.
6. **Keine erfundenen medizinischen Daten** — keine Diagnosen, Medikamente, Dosierungen, PZN, Wirkstoffe, Laborwerte oder Behandlungsinformationen erfinden oder schätzen.
7. **Keine automatische medizinische Interpretation** — Anzeigen, Sortieren, Verknüpfen ja; eigenständige Diagnose oder Therapieempfehlung nein.
8. **Backup und Wiederherstellung gehören zum Kernumfang** — ein System ohne getestete Wiederherstellung gilt nicht als fertig.

## Authentifizierung

Mindestens erforderlich:

- Benutzeranmeldung
- sichere Passwortspeicherung
- Session-Timeout
- Schutz vor Brute Force
- CSRF-Schutz bei Cookie-Sessions
- sichere Cookies
- Logout auf allen Geräten

Später möglich: Zwei-Faktor-Authentifizierung, Passkeys.

Konkrete Strategie entschieden in ADR-007 (`docs/ENTSCHEIDUNGEN.md`) und `docs/specs/Authentifizierung.md`: serverseitige Sessions, Argon2id, sitzungsgebundenes CSRF-Token, CLI-basierte Ersteinrichtung/Passwort-Wiederherstellung, keine öffentliche Registrierung. Datenbankgrundlage (`users`, `sessions`, `login_attempts`) seit HC-03.2 implementiert (`docs/fortschritt/HC-03.2.md`). Seit HC-03.3 sind CLI-Ersteinrichtung und CLI-Passwort-Wiederherstellung mit Argon2id-Hashing implementiert (`backend/src/modules/auth/`, `docs/fortschritt/HC-03.3.md`). Seit HC-03.4 sind Login, Logout (inkl. „Logout auf allen Geräten") und Sitzungsprüfung implementiert (`POST /api/auth/login`/`logout`/`logout-all`, `GET /api/auth/session`, `backend/src/middleware/sessionCheckMiddleware.ts`, `docs/fortschritt/HC-03.4.md`). Seit HC-03.5 sind CSRF-Prüfung (Header-basiert, zeitkonstanter Vergleich, plus Login-CSRF-Schutz über Origin/Referer), Rate Limiting (Konto- und Quell-Fingerprint, `login_attempts`-basiert) und Sicherheitsheader implementiert (`backend/src/middleware/{csrfCheckMiddleware,originCheckMiddleware,securityHeadersMiddleware}.ts`, `docs/fortschritt/HC-03.5.md`) — **HC-03 (Authentifizierung und Sicherheit) ist damit vollständig abgeschlossen**, alle in diesem Abschnitt genannten Mindestanforderungen sind erfüllt.

## Transportverschlüsselung

- Produktion ausschließlich über HTTPS.
- Keine sensiblen Daten in URL-Parametern.
- Keine Tokens in Logs.

## Datenspeicherung

- Keine geheimen Werte im Repository.
- Keine Klartext-Passwörter.
- Keine sensiblen Daten in Browser-LocalStorage, sofern vermeidbar.
- Keine geräteabhängigen Schlüssel, die Backups unbrauchbar machen.
- Schlüssel und Backups müssen dauerhaft wiederherstellbar sein.

## Protokollierung

Audit-Einträge sollen mindestens enthalten: Zeitpunkt, Benutzer, Aktion, betroffener Datensatz, Ergebnis, optionale Begründung.

Gesundheitsdaten selbst dürfen nicht unnötig in technische Logs geschrieben werden.

## Datenschutz

- Keine externen Tracker, keine Werbung.
- Keine Telemetrie ohne ausdrückliche Aktivierung.
- Keine Übertragung medizinischer Inhalte an Dritte.
- Datenexport und vollständige Löschung müssen grundsätzlich möglich sein.

## Paperless-Zugangsdaten

- Niemals im Quellcode, niemals in Git.
- Ausschließlich über Umgebungsvariablen oder Secret-Dateien.

## Datenzugriff (ergänzt nach ADR-006)

- Keine SQL-Abfragen aus Benutzereingaben zusammensetzen.
- Ausschließlich parametrisierte Abfragen beziehungsweise Drizzle-Abfragen.
- Datenbankfehler nicht ungefiltert an das Frontend senden.
- Keine Gesundheitsdaten in Logs.
- Keine Medikamentennamen, Diagnosen oder Dokumenttitel in technischen Standardlogs.
- Keine Secrets im Drizzle-Konfigurationscode.
- Datenbankpfad und Paperless-Zugangsdaten ausschließlich serverseitig.
- Backups müssen Datenbank und Paperless-Dokumentbestand konsistent berücksichtigen.
- Restore-Tests sind verpflichtend, bevor das System als produktionsbereit gilt.

Details: `docs/PROJEKT.md` Abschnitte 3 und 9; Datenbank-spezifische Regeln: `docs/ENTSCHEIDUNGEN.md` ADR-006.
