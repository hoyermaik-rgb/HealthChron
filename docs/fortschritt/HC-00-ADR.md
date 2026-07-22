# HC-00-ADR – Architekturgrundentscheidungen nach HC-00

## Status

Abgeschlossen (ADR-001 bis ADR-006 angenommen)

## Ausgangslage

Nach dem HC-00-Basiscommit (`e79d386`, „docs: establish HealthChron project foundation HC-00") enthielt `docs/ENTSCHEIDUNGEN.md` sechs offene Architekturentscheidungen (ADR-001 bis ADR-006, alle Status „offen"). HC-01 (Datenbankgrundlage) darf laut Roadmap erst beginnen, wenn die grundlegenden Architekturentscheidungen dokumentiert sind. Dieser Schritt traf zunächst die verbindlichen Entscheidungen für fünf der sechs Punkte und bereitete den sechsten (konkrete Technologieauswahl) als Vergleich vor; in einem zweiten Durchgang wurde auch ADR-006 final entschieden — weiterhin ohne Projektdateien oder Code zu erzeugen.

## Getroffene Entscheidungen

| ADR     | Thema                   | Entscheidung                                                                                                                                                                                   | Status         |
| ------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| ADR-001 | Datenbank               | SQLite als produktive Datenbank                                                                                                                                                                | Angenommen     |
| ADR-002 | Anwendungsabgrenzung    | Eigenständige Anwendung, keine Integration in SymptoChron                                                                                                                                      | Angenommen     |
| ADR-003 | Dokumentensystem        | Paperless-ngx bleibt führend, keine Dokument-Duplizierung                                                                                                                                      | Angenommen     |
| ADR-004 | Betriebsmodell          | Lokal/selbst gehostet, Einzelnutzer, HTTPS-only, keine öffentliche API                                                                                                                         | Angenommen     |
| ADR-005 | Paperless-Schnittstelle | Ausschließlich über Paperless-API, Secrets nie im Repo/Frontend/Logs                                                                                                                           | Angenommen     |
| ADR-006 | Technologieauswahl      | TypeScript, React (Frontend), Node.js (Backend), SQLite über Drizzle ORM + `better-sqlite3`, Drizzle Kit (Migrationen), Vitest, Playwright. Prisma und reine direkte SQLite-Schicht verworfen. | **Angenommen** |

## Gewählter Technologie-Stack (ADR-006, final)

- TypeScript (durchgängig Frontend + Backend)
- React für das Frontend
- Node.js für das Backend
- SQLite als produktive Datenbank
- `better-sqlite3` als SQLite-Treiber
- Drizzle ORM als typisierte Datenbankschicht
- Drizzle Kit für versionierte SQL-Migrationen
- Vitest für Unit- und Integrationstests
- Playwright für E2E-Tests

## Verworfene Alternativen

- **Prisma** (ORM-Alternative zu Drizzle): verworfen, weil es für dieses SQLite-zentrierte Einzelbenutzerprojekt eine größere Abstraktions- und Werkzeugschicht einführen würde, als nötig ist; HealthChron soll näher an nachvollziehbarem SQL bleiben.
- **Ausschließlich direkte `better-sqlite3`-Zugriffsschicht** (ohne ORM): verworfen, weil dann Typisierung, Migrationen, Beziehungen, Mapper und wiederkehrende Abfragen weitgehend selbst entwickelt und dauerhaft gepflegt werden müssten.
- **PostgreSQL** (statt SQLite, ADR-001): verworfen für die erste Version, da kein Mehrbenutzerbetrieb und keine hohe Schreib-Parallelität vorgesehen sind.

## Begründungen

Siehe `docs/ENTSCHEIDUNGEN.md` für die vollständige Begründung je ADR. Kernpunkte:

- **ADR-001 (SQLite):** Einzelnutzerbetrieb ohne hohe Schreib-Parallelität, geringerer Betriebsaufwand, einfach zu sichern; Datenzugriffsschicht wird migrationsfähig auf PostgreSQL angelegt, Migration wird erst bei Mehrbenutzerbedarf geprüft. Verbindliche Regel: genau eine produktive SQLite-Datenbank, keine getrennten Fachdatenbanken.
- **ADR-002 (eigenständig):** HealthChron und SymptoChron haben unterschiedliche fachliche Verantwortlichkeiten; Trennung reduziert Kopplung und erleichtert Wartung, Tests, Backup/Restore. Eine spätere kontrollierte Schnittstelle bleibt möglich.
- **ADR-003 (Paperless-ngx):** Vermeidet Dokument-Duplizierung; HealthChron speichert nur Dokument-ID, fachliche Zuordnung und optionale Anzeige-Metadaten, nicht die Dokument-ID als alleinige fachliche Information.
- **ADR-004 (Betriebsmodell):** Ergibt sich direkt aus den Grundprinzipien in `docs/PROJEKT.md` (Local First, keine externen Gesundheitsdaten-Dienste).
- **ADR-005 (Paperless-Schnittstelle):** Zwingt Secret-Handling serverseitig über Umgebungsvariablen, `.env` bleibt in `.gitignore`, `.env.example` nur mit Platzhaltern.
- **ADR-006 (Drizzle ORM + better-sqlite3):** Drizzle bietet eine typisierte TypeScript-Datenbankschicht, bleibt nah an SQL, unterstützt SQLite/`better-sqlite3` direkt, verwaltet Schemaänderungen über nachvollziehbare SQL-Migrationen und reduziert selbst zu entwickelnde Mapper-/CRUD-Infrastruktur, ohne eine spätere Migration auf ein anderes relationales System unnötig zu erschweren. `better-sqlite3` bietet eine einfache, kontrollierbare, transaktionsfähige SQLite-Anbindung ohne Netzwerk-/Cloud-Abhängigkeit; synchrone Zugriffe sind für den geplanten Einzelnutzerbetrieb akzeptabel.

## Verbindliche Datenbankregeln (ADR-006)

- **Zentrale Zugriffsschicht:** alle produktiven DB-Zugriffe nur über eine zentrale serverseitige Datenbankschicht; React/Browser nie direkt auf die SQLite-Datei; keine verteilten Direktabfragen außerhalb dieser Schicht (Ausnahmen nur für versionierte Migrationen und zentral gekapselte Spezialabfragen).
- **Datenbankdatei:** genau eine produktive SQLite-Datei, technisch getrennte Testdatenbank erlaubt, keine Datenbankdateien im Git, Pfad nur serverseitig konfiguriert, im Frontend unbekannt.
- **Migrationen:** jede Schemaänderung versioniert, angewendete Migrationen werden nicht nachträglich verändert (Korrekturen nur über neue Migration), vorherige Prüfung auf Kopie/Testdatenbank, kein stillschweigender Datenverlust, destruktive Migrationen brauchen dokumentierte Sicherungs-/Rückfallstrategie, Datenbankversion technisch nachvollziehbar.
- **Transaktionen:** verpflichtend mindestens bei Arztbesuch+Fahrt/Kosten, Medikamentendosis-Änderung mit Historie, Importen, Restore, Löschungen mit Abhängigkeiten, fachlich zusammengehörigen Mehrtabellen-Änderungen — vollständig erfolgreich oder vollständig zurückgerollt.
- **SQLite-Pragmas:** endgültig erst in HC-01 festgelegt/getestet; mindestens zu prüfen: `foreign_keys` (muss ON sein), `busy_timeout`, `journal_mode` (WAL nicht allein aus Performancegründen, Haltbarkeit bei WAL ausdrücklich prüfen), `synchronous` (Datenhaltbarkeit vor Schreibgeschwindigkeit).
- **Zeit-/Zahlenwerte:** Zeitstempel eindeutig/konsistent, Kalenderdaten ohne Uhrzeit getrennt von Zeitpunkten behandeln, Entfernungen nicht als unstrukturierter Text, Geldbeträge nicht als unkontrollierte Gleitkommazahlen — konkrete Speicherung von Geld/Entfernung/Dosierung wird im Datenmodell in HC-01 festgelegt.

Vollständiger Wortlaut: `docs/ENTSCHEIDUNGEN.md` ADR-006.

## Geänderte Dateien

- `docs/ENTSCHEIDUNGEN.md` — ADR-001/002 von „offen" auf „Angenommen" mit vollständiger Begründung; ADR-003/004/005 neu (Angenommen); ADR-006 final von „Vorgeschlagen" auf „Angenommen" gesetzt (Drizzle ORM + `better-sqlite3`, kein Prisma, keine reine direkte Schicht) inklusive verbindlicher Datenbankregeln (Zugriffsschicht, Datei, Migrationen, Transaktionen, Pragmas, Zeit-/Zahlenwerte); vormalige ADR-003/004/005 (Auth, Backup-Verschlüsselung, PWA) zu ADR-007/008/009 umnummeriert, Inhalt unverändert, weiterhin „offen".
- `docs/ARCHITEKTUR.md` — logische Architektur (Browser/React → HTTPS → Node.js-Backend → Drizzle ORM → `better-sqlite3` → `healthchron.db`) ergänzt; Datenbank-/Frontend-/Backend-Abschnitte als entschieden markiert.
- `docs/SICHERHEIT.md` — Abschnitt „Datenzugriff" ergänzt (parametrisierte/Drizzle-Abfragen, keine ungefilterten DB-Fehler ans Frontend, keine Gesundheitsdaten/Medikamentennamen/Diagnosen in Standardlogs, keine Secrets im Drizzle-Konfigurationscode, Backup-Konsistenz DB+Paperless, verpflichtende Restore-Tests).
- `docs/RISIKEN.md` — drei neue Risiken ergänzt: gleichzeitige SQLite-Schreibzugriffe, native Abhängigkeit von `better-sqlite3`, fehlerhafte Migrationen (jeweils mit Maßnahmen).
- `docs/ROADMAP.md` — Abschnitt „Architekturgrundentscheidungen" als abgeschlossen markiert, HC-01 nicht mehr gesperrt aber ausdrücklich als „noch nicht begonnen" markiert, nächster Schritt „HC-00-ADR committen; anschließend HC-01 … beginnen" eingetragen.
- `_FORTSCHRITT.md` — Aktueller Stand, Nächster Schritt, Offene Fragen und Cockpit-Kurzfassung auf den finalen ADR-Stand aktualisiert.
- `docs/fortschritt/HC-00-ADR.md` — dieser Bericht (neu, dann in diesem Schritt vervollständigt).

Keine weiteren Dateien wurden verändert. `docs/PROJEKT.md`, `docs/TESTPLAN.md`, `docs/fortschritt/HC-00.md` und `.gitignore` sind gegenüber dem HC-00-Basiscommit unverändert.

## Datenbankänderungen

Keine. Es existiert weiterhin keine Datenbank, kein Schema, keine Migration — ADR-001/ADR-006 legen nur die künftige Technologie und ihre Regeln fest.

## Sicherheitsbewertung

Keine Codeänderung mit Sicherheitsrelevanz. ADR-004/005/006 und die Ergänzungen in `SICHERHEIT.md` verschärfen die bestehenden Regeln (HTTPS-only, Secrets nie im Repo, parametrisierte Abfragen, keine Gesundheitsdaten in Logs) um konkrete Betriebs-, Schnittstellen- und Datenzugriffsregeln, ohne dass bereits Code existiert, der davon betroffen wäre.

## Nicht umgesetzte Punkte

- Kein `package.json`, keine Abhängigkeiten installiert, kein Anwendungscode erzeugt (wie beauftragt).
- HC-01 (Datenbankgrundlage) wurde **nicht begonnen** — weder Schema noch Migrationen noch sonstiger Code.
- ADR-007 bis ADR-009 (Authentifizierungsstrategie, Backup-Verschlüsselung, PWA-Zeitpunkt) bleiben bewusst offen — sie sind erst vor den jeweiligen späteren Phasen (HC-02, HC-10, HC-04) relevant und nicht Teil dieses Auftrags.
- Die konkrete SQLite-Pragma-Konfiguration und die Speicherung von Geld-/Entfernungs-/Dosierungswerten sind laut ADR-006 bewusst erst für HC-01 vorgesehen.

## Offene Technologieentscheidung

Keine mehr innerhalb von ADR-001 bis ADR-006 — alle sechs sind final „Angenommen". Offen bleiben ausschließlich ADR-007 bis ADR-009 (nicht Teil dieses Auftrags, erst vor HC-02/HC-10/HC-04 relevant).

## Auswirkungen auf HC-01

HC-01 (Datenbankgrundlage) ist ab dem Commit dieses ADR-Stands nicht mehr durch offene Architekturentscheidungen gesperrt. HC-01.1 (Datenbankschema entwerfen) und HC-01.2 (Migrationen einführen) können auf Basis von Drizzle ORM + `better-sqlite3` und den verbindlichen Datenbankregeln aus ADR-006 beginnen — **dieser Auftrag beginnt HC-01 selbst noch nicht.**

## Tests und Verifikation

Nicht anwendbar — es existiert kein Code. `npm run lint`/`npm test`/`npm run build` greifen weiterhin nicht.

## Durchgeführte Prüfungen

- `git status --short` — vor dieser Änderung: exakt der erwartete Zwischenstand (`_FORTSCHRITT.md`, `docs/ENTSCHEIDUNGEN.md`, `docs/ROADMAP.md` geändert, `docs/fortschritt/HC-00-ADR.md` neu). Nach dieser Änderung zusätzlich `docs/ARCHITEKTUR.md`, `docs/SICHERHEIT.md`, `docs/RISIKEN.md` geändert — keine Dateien aus dem Cockpit-Home-Repo oder anderen Projekten betroffen.
- `git diff --check` — keine Whitespace-Fehler.
- Manuelle Sichtprüfung: keine Secrets, keine Datenbankdatei, kein `package.json`, kein `node_modules`, kein Produktivcode ergänzt.

## Git-Status (vor dem ADR-Commit)

```text
 M _FORTSCHRITT.md
 M docs/ARCHITEKTUR.md
 M docs/ENTSCHEIDUNGEN.md
 M docs/RISIKEN.md
 M docs/ROADMAP.md
 M docs/SICHERHEIT.md
?? docs/fortschritt/HC-00-ADR.md
```

**Hinweis:** Diese Änderungen werden im Anschluss an diesen Bericht in **einem** separaten Commit („docs: finalize HealthChron architecture decisions") zusammengefasst. Seit dem HC-00-Basiscommit (`e79d386`) wurde bis dahin kein weiterer Commit erstellt und kein Push durchgeführt.

## Ergebnis

Alle sechs Architekturgrundentscheidungen (ADR-001 bis ADR-006) sind verbindlich getroffen und dokumentiert, inklusive der final entschiedenen Technologieauswahl (React+TypeScript, Node.js+TypeScript, SQLite über Drizzle ORM + `better-sqlite3`, Drizzle Kit, Vitest, Playwright) und der zugehörigen verbindlichen Datenbankregeln. Es wurde weiterhin **kein Produktivcode erstellt** und **HC-01 wurde nicht begonnen**.

## Restrisiken

Drei neue, spezifisch aus ADR-006 folgende Risiken in `docs/RISIKEN.md` ergänzt (gleichzeitige SQLite-Schreibzugriffe, native `better-sqlite3`-Abhängigkeit, fehlerhafte Migrationen) — alle Status „offen", noch nicht wirksam, da kein Code existiert. Die ursprünglichen zehn Risiken bleiben unverändert.

## Commit-Status

Nicht committed (wird unmittelbar nach diesem Bericht in einem eigenen Commit zusammengefasst)
