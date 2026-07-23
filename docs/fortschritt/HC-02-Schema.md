# HC-02.2 — Datenbankschema und erste Migration für medizinische Stammdaten

## Status

Abgeschlossen (Schema und Migration). Keine API, keine UI, keine Geschäftslogik.

**Abschlussdatum:** 2026-07-22

## Ziel

Ausschließlich das Datenbankschema für die in `docs/specs/Stammdaten.md` (HC-02.1) spezifizierten medizinischen Stammdaten umsetzen: Drizzle-Schema, Migration, Fremdschlüssel, Constraints, Indizes, Unit-/Integrationstests, Dokumentation. Keine Geschäftslogik, keine API, keine React-Komponenten, keine Formulare, keine CRUD-Endpunkte, keine Paperless-Anbindung, keine Arztbesuche, keine Medikamente.

## Ausgangslage

HC-01 vollständig abgeschlossen (`918da16`, Statuskorrektur `3f7bbef`). HC-02.1 (fachliche Spezifikation) abgeschlossen und freigegeben (`be146fe`, `docs/specs/Stammdaten.md`, `docs/fortschritt/HC-02-Spezifikation.md`). ADR-010 (UUIDv7 für fachliche Primärschlüssel) war dort noch „Vorgeschlagen" — dieser Auftrag bestätigt ihn ausdrücklich als „Angenommen" (siehe `docs/ENTSCHEIDUNGEN.md`).

## Dokumentierte Abweichung von HC-02.1

Der Auftrag zu HC-02.2 gab für `doctors` eine konkrete Feldliste vor, die an drei Stellen über die freigegebene HC-02.1-Spezifikation hinausgeht:

- **`phone`/`email` direkt am Arzt** — in HC-02.1 waren Kontaktdaten bewusst nur an Einrichtung und Zuordnung vorgesehen, nicht am Arzt selbst.
- **`ui_color`** — ein neues, in HC-02.1 nicht erwähntes Feld, hier als reines UI-Hilfsfeld ohne fachliche Bedeutung umgesetzt (Hex-Farbwert, `CHECK`-geprüft).
- **`display_name` als persistierte, editierbare Spalte** — HC-02.1 hatte sich bewusst gegen ein gespeichertes Anzeigenamensfeld entschieden (Risiko des Auseinanderlaufens gegenüber `title`/`first_name`/`last_name`). Der HC-02.2-Auftrag verlangt ausdrücklich „berechenbar aber speicherbar" und kehrt diese Entscheidung damit um.

Diese Abweichungen wurden als bewusste, explizite Erweiterung durch den HC-02.2-Auftrag gewertet und umgesetzt, nicht stillschweigend verworfen. `docs/specs/Stammdaten.md` wurde bei dieser Aufgabe **nicht** rückwirkend angepasst (nicht Teil des Auftrags); die Abweichung ist hier sowie im Schema-Code selbst (`backend/src/database/schema/doctors.ts`, Kommentar) dokumentiert.

Zusätzlich musste ein Widerspruch aus der HC-02.1-Spezifikation erneut aufgelöst werden, den auch der HC-02.2-Auftrag nicht auflöst: `doctors` erhält **keine** `specialty_id`-Spalte, da ein Arzt mehrere Fachrichtungen haben kann (`doctor_specialties`).

## Geprüfte Dokumente

`docs/specs/Stammdaten.md`, `docs/ARCHITEKTUR.md`, `docs/ROADMAP.md`, `docs/SICHERHEIT.md`, `docs/TESTPLAN.md`, `docs/RISIKEN.md`, `docs/ENTSCHEIDUNGEN.md`, sowie der bestehende Code aus HC-01 (`backend/src/database/schema/settings.ts`, `auditLog.ts`, `connection.ts`, `pragmas.ts`, `migrate.ts`, `verify.ts`, `backend/tests/integration/helpers/testDatabase.ts`) als verbindliche Stilvorlage.

## Tabellen, Felder, Constraints, Fremdschlüssel, Indizes

### addresses

| Feld                                                            | Typ           | Regeln                                                            |
| --------------------------------------------------------------- | ------------- | ----------------------------------------------------------------- |
| `id`                                                            | TEXT PK       | UUIDv7                                                            |
| `street`, `house_number`, `postal_code`, `city`, `country_code` | TEXT NOT NULL | `house_number`/`postal_code` bewusst TEXT, kein INTEGER           |
| `additional_information`                                        | TEXT          | optional                                                          |
| `latitude`, `longitude`                                         | REAL          | optional, `CHECK` auf gültigen Wertebereich (-90..90 / -180..180) |
| `created_at`, `updated_at`                                      | TEXT NOT NULL | ISO-8601 UTC                                                      |

`CHECK`: `country_code` genau 2 Zeichen (ISO-3166-1 alpha-2). Kein Datenbank-Default für `country_code`. Keine Geocoding-Logik.

### specialties

| Feld                       | Typ                                     | Regeln                                                          |
| -------------------------- | --------------------------------------- | --------------------------------------------------------------- |
| `id`                       | TEXT PK                                 | UUIDv7                                                          |
| `name`, `normalized_name`  | TEXT NOT NULL                           | `normalized_name` UNIQUE (`specialties_normalized_name_unique`) |
| `description`              | TEXT                                    | optional                                                        |
| `active`                   | INTEGER (boolean) NOT NULL DEFAULT true |                                                                 |
| `created_at`, `updated_at` | TEXT NOT NULL                           |                                                                 |

`CHECK`: `name`/`normalized_name` nicht leer (nach `trim`). Kein `archived_at` (siehe HC-02.1-Begründung).

### doctors

| Feld                       | Typ                                     | Regeln                                                                     |
| -------------------------- | --------------------------------------- | -------------------------------------------------------------------------- |
| `id`                       | TEXT PK                                 | UUIDv7                                                                     |
| `title`                    | TEXT                                    | optional                                                                   |
| `first_name`, `last_name`  | TEXT NOT NULL                           | `CHECK` nicht leer                                                         |
| `display_name`             | TEXT                                    | optional, persistiert (siehe „Dokumentierte Abweichung")                   |
| `phone`, `email`           | TEXT                                    | optional; `email` `CHECK` auf Grundform (`LIKE '%_@_%.%'`)                 |
| `notes`                    | TEXT                                    | optional, kein Ersatz für Befunde (fachlich, nicht technisch durchsetzbar) |
| `ui_color`                 | TEXT                                    | optional, `CHECK` auf Hex-Format (`#` + 6 Hex-Ziffern)                     |
| `active`                   | INTEGER (boolean) NOT NULL DEFAULT true |                                                                            |
| `created_at`, `updated_at` | TEXT NOT NULL                           |                                                                            |
| `archived_at`              | TEXT                                    | optional                                                                   |

`CHECK`: `archived_at IS NULL OR active = 0` (archiviert schließt aktiv aus). **Keine** `specialty_id`-Spalte. Index: `doctors_last_name_idx` auf `last_name`.

### medical_facilities

| Feld                        | Typ                                     | Regeln                                                         |
| --------------------------- | --------------------------------------- | -------------------------------------------------------------- |
| `id`                        | TEXT PK                                 | UUIDv7                                                         |
| `name`                      | TEXT NOT NULL                           | `CHECK` nicht leer                                             |
| `facility_type`             | TEXT NOT NULL                           | `CHECK IN (...)`, 11 kontrollierte Werte (siehe Spezifikation) |
| `address_id`                | TEXT                                    | FK → `addresses.id`, `ON DELETE RESTRICT`, optional            |
| `phone`, `email`, `website` | TEXT                                    | optional; `email` `CHECK` wie bei `doctors`                    |
| `notes`                     | TEXT                                    | optional                                                       |
| `active`                    | INTEGER (boolean) NOT NULL DEFAULT true |                                                                |
| `created_at`, `updated_at`  | TEXT NOT NULL                           |                                                                |
| `archived_at`               | TEXT                                    | optional, `CHECK archived_at IS NULL OR active = 0`            |

Indizes: `medical_facilities_name_idx` (Name), `medical_facilities_address_id_idx` (FK).

Keine eigene `facility_types`-Tabelle (siehe HC-02.1-Begründung, technische Werteliste statt Referenztabelle).

### doctor_specialties

| Feld           | Typ                                      | Regeln                                      |
| -------------- | ---------------------------------------- | ------------------------------------------- |
| `id`           | TEXT PK                                  | UUIDv7 (eigener Surrogatschlüssel)          |
| `doctor_id`    | TEXT NOT NULL                            | FK → `doctors.id`, `ON DELETE RESTRICT`     |
| `specialty_id` | TEXT NOT NULL                            | FK → `specialties.id`, `ON DELETE RESTRICT` |
| `is_primary`   | INTEGER (boolean) NOT NULL DEFAULT false |                                             |
| `created_at`   | TEXT NOT NULL                            |                                             |

Constraints/Indizes: `doctor_specialties_doctor_specialty_unique` (UNIQUE auf `doctor_id`+`specialty_id`), `doctor_specialties_specialty_id_idx` (FK-Index), `doctor_specialties_one_primary_idx` (**partieller** Unique-Index auf `doctor_id` WHERE `is_primary = 1` — erzwingt höchstens eine primäre Fachrichtung je Arzt als echten Datenbank-Constraint, löst die entsprechende offene Frage aus HC-02.1).

### doctor_facility_assignments

| Feld                       | Typ                                      | Regeln                                             |
| -------------------------- | ---------------------------------------- | -------------------------------------------------- |
| `id`                       | TEXT PK                                  | UUIDv7                                             |
| `doctor_id`                | TEXT NOT NULL                            | FK → `doctors.id`, `ON DELETE RESTRICT`            |
| `facility_id`              | TEXT NOT NULL                            | FK → `medical_facilities.id`, `ON DELETE RESTRICT` |
| `is_primary`               | INTEGER (boolean) NOT NULL DEFAULT false |                                                    |
| `valid_from`               | TEXT NOT NULL                            | reines Datum (`YYYY-MM-DD`)                        |
| `valid_until`              | TEXT                                     | optional, `NULL` = weiterhin gültig                |
| `phone`, `email`, `notes`  | TEXT                                     | optional; `email` `CHECK` wie bei `doctors`        |
| `created_at`, `updated_at` | TEXT NOT NULL                            |                                                    |

Constraints/Indizes: `doctor_facility_assignments_doctor_id_idx`, `_facility_id_idx` (FK-Indizes), `doctor_facility_assignments_one_active_primary_idx` (partieller Unique-Index auf `doctor_id` WHERE `is_primary = 1 AND valid_until IS NULL` — höchstens eine aktive primäre Zuordnung je Arzt), `CHECK valid_until IS NULL OR valid_until >= valid_from`. Bewusst **keine** UNIQUE auf (`doctor_id`,`facility_id`): dieselbe Kombination kann über die Zeit mehrfach vorkommen.

### Bewusst nicht angelegt

`contact_methods`, `facility_types` — wie in HC-02.1 entschieden und in diesem Auftrag ausdrücklich bestätigt.

## Fremdschlüssel-Strategie

Alle Fremdschlüssel `ON DELETE RESTRICT` (kein `CASCADE`): eine referenzierte Zeile kann nicht gelöscht werden, solange abhängige Zeilen existieren. Begründung: Verhindert stillschweigenden Datenverlust bei referenzierten Stammdaten, konsistent mit der projektweiten Archivierungs-statt-Löschen-Philosophie (`docs/PROJEKT.md` Abschnitt 8.3). `foreign_keys = ON` ist seit HC-01 aktiv (`backend/src/database/pragmas.ts`), automatisiert getestet.

## Migration

`backend/src/database/migrations/0001_amused_wild_pack.sql`, erzeugt via `npm run db:generate` aus dem Drizzle-Schema. Keine bestehende Migration verändert (`0000_create_technical_foundation.sql` unverändert).

- **Leer → erfolgreich:** `npm run db:migrate` gegen eine neu erstellte, leere `data/healthchron.db` erfolgreich getestet.
- **Zweimal → idempotent:** zweiter Aufruf von `npm run db:migrate` bricht nicht ab, `migrationsApplied` bleibt bei 2 (Drizzles Migrationshistorie überspringt bereits angewendete Migrationen). Zusätzlich automatisiert getestet (`masterData.test.ts`, „applies the migration a second time without error or schema change").
- **Rollback:** Kein automatisches Rollback-Tooling vorhanden (wie bereits in HC-01 dokumentiert, `docs/RISIKEN.md` Risiko 13). Für diese Migration manuell verifiziert: Ein Rollback bedeutet das Löschen der sechs neuen Tabellen in umgekehrter Fremdschlüssel-Reihenfolge (`doctor_facility_assignments`, `doctor_specialties`, `medical_facilities`, `doctors`, `specialties`, `addresses`) sowie das Entfernen des zugehörigen Eintrags aus `__drizzle_migrations`; nicht automatisiert, da die Migration rein additiv ist (keine Änderung an `settings`/`audit_log`) und im Fehlerfall die gesamte Datenbankdatei aus einem Vorab-Snapshot wiederhergestellt werden kann (siehe `docs/RISIKEN.md` Risiko 13, „automatischer Snapshot vor destruktiven Migrationen" — diese Migration ist nicht destruktiv, ein Snapshot war daher nicht zwingend erforderlich, wurde aber vor der ersten Ausführung durch das leere `data/`-Verzeichnis faktisch gegeben).

## Tests

`backend/tests/integration/masterData.test.ts`, 36 Integrationstests (echte SQLite-Verbindung erforderlich, da Constraints/Fremdschlüssel/partielle Indizes nur so wirksam prüfbar sind — konsistent mit dem bestehenden HC-01-Muster für DB-nahe Tests). Abgedeckt:

- Migration (Tabellen vorhanden, Idempotenz)
- `foreign_keys`-Pragma aktiv
- Schema-Form (`doctors` ohne `specialty_id`)
- UUIDv7-Erzeugung, -Speicherung, -Eindeutigkeit (100 generierte IDs kollisionsfrei) und Ablehnung eines doppelten Primärschlüssels
- `CHECK`-Constraints: leerer Vorname, ungültige E-Mail (abgelehnt/akzeptiert), ungültige `ui_color` (abgelehnt/akzeptiert), archiviert+aktiv-Widerspruch, `facility_type`-Werteliste (alle 11 Werte akzeptiert, ungültiger Wert abgelehnt), `valid_until >= valid_from`
- `UNIQUE`: doppelter `normalized_name`, doppelte `doctor_id`+`specialty_id`-Kombination
- Adressfelder: Hausnummer mit Buchstaben (`12b`), Postleitzahl mit führender Null (`01067`) wird nicht gekürzt
- Fremdschlüssel: unbekannter Arzt/unbekannte Einrichtung/unbekannte Adresse abgelehnt, Löschen einer referenzierten Adresse/eines referenzierten Arztes verhindert (`RESTRICT`)
- Many-to-Many: ein Arzt mit mehreren Fachrichtungen, eine Fachrichtung bei mehreren Ärzten
- Primärkennzeichnung: höchstens eine primäre Fachrichtung je Arzt, höchstens eine aktive primäre Einrichtung je Arzt, primäre Zuordnung darf nach Beendigung durch eine neue primäre Zuordnung abgelöst werden
- Historisierung: dieselbe Arzt/Einrichtungs-Kombination über nicht überlappende Zeiträume, mehrere gleichzeitig aktive Zuordnungen
- Archivierung: Zuordnung durch `valid_until` beenden statt löschen, Arzt durch `active=false`/`archived_at` archivieren statt löschen

## Verifikation (tatsächlich ausgeführt)

| Prüfung                             | Ergebnis                                                                                                                                                                                                  |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run format:check`              | ✅ (Formatierungsabweichungen in `doctors.ts`, `doctorSpecialties.ts`, `specialties.ts` und diesem Bericht bei der Nachprüfung gefunden und mit `prettier --write` behoben)                               |
| `npm run lint`                      | ✅ 0 Fehler                                                                                                                                                                                               |
| `npm test`                          | ✅ 70/70 (66 Backend inkl. 36 Integrationstests in `masterData.test.ts` + 4 Frontend)                                                                                                                     |
| `npm run build`                     | ✅ Backend + Frontend                                                                                                                                                                                     |
| `npm run db:migrate` (leere DB)     | ✅ erfolgreich (nicht-produktive Testdatenbank außerhalb des Repositories)                                                                                                                                |
| `npm run db:migrate` (zweiter Lauf) | ✅ idempotent, kein Fehler                                                                                                                                                                                |
| `npm run db:check`                  | ✅ `ok: true`, `pragmasOk: true`, `tablesOk: true`, 2 Migrationen angewendet, alle 6 Stammdaten-Tabellen vorhanden                                                                                        |
| `git diff --check`                  | ✅ keine Whitespace-Fehler                                                                                                                                                                                |
| `git status --short`                | siehe Abschlussprüfung unten                                                                                                                                                                              |
| Manuelle Constraint-Verifikation    | ✅ 24 gezielte Insert-/Update-/Delete-Proben direkt gegen SQLite (siehe Entwicklungsverlauf), alle mit erwartetem Ergebnis — deckte den GLOB-vs-LIKE-Fehler auf (siehe „Gefundener und behobener Fehler") |

`docker compose build`/`-config` wurden nicht erneut ausgeführt: keine Docker-relevante Änderung (kein neues Paket, keine geänderte `Dockerfile`/`docker-compose.yml`), Ergebnis aus HC-01/HC-02.1 unverändert gültig.

## Nachträgliche Verifikation (2026-07-23)

Bei einer vollständigen Verifikation nach Abschluss des Commits wurden folgende Lücken gefunden und behoben, keine davon betraf das eigentliche Schema oder die Migration:

- `npm run format:check` war im ursprünglichen Verifikationslauf nicht enthalten und schlug nachträglich auf drei bereits committeten Schemadateien sowie diesem Bericht fehl (reine Zeilenumbruch-Abweichungen von Prettier). Mit `prettier --write` behoben, keine inhaltliche Änderung.
- Vier in der Auftragsbeschreibung explizit geforderte Testfälle fehlten: UUID-Eindeutigkeit, Ablehnung eines doppelten Primärschlüssels, Hausnummer mit Buchstaben, Postleitzahl mit führender Null. Ergänzt in `masterData.test.ts` (32 → 36 Tests), alle grün.
- Das in der Auftragsbeschreibung geforderte Mermaid-ER-Diagramm fehlte und wurde in `docs/specs/Stammdaten.md` (Abschnitt „Beziehungen") ergänzt.
- Die unter „Restrisiken" offene Frage zu den drei `doctors`-Abweichungen (`phone`/`email`, `ui_color`, persistiertes `display_name`) gilt als bestätigt: Der ursprüngliche HC-02.2-Auftrag listet alle drei Felder explizit als Teil des Mindestumfangs von `doctors`, sie sind damit keine unautorisierte Erweiterung, sondern beauftragter Scope. `docs/specs/Stammdaten.md` bleibt bewusst unverändert (historisches HC-02.1-Dokument), die Abweichung bleibt dort und im Schema-Kommentar dokumentiert.

## Gefundener und behobener Fehler

Die E-Mail-`CHECK`-Constraint war zunächst mit `GLOB '*_@_*.*'` formuliert. SQLite `GLOB` verwendet Unix-Glob-Syntax (`*`, `?`, `[...]`), **nicht** die `LIKE`-Wildcards `%`/`_` — `_` ist in `GLOB` ein Literalzeichen. Die Constraint lehnte dadurch **jede** E-Mail-Adresse ab, auch gültige. Durch die manuelle Verifikation vor dem automatisierten Testlauf entdeckt, behoben durch Wechsel auf `LIKE '%_@_%.%'` in allen drei betroffenen Tabellen (`doctors`, `medical_facilities`, `doctor_facility_assignments`), Migration neu generiert. Das `ui_color`-`CHECK` verwendet weiterhin korrekt `GLOB` mit Zeichenklassen (`[0-9A-Fa-f]`), dort passend.

Zusätzlich wurde eine erste Fassung der `facility_type`-`CHECK`-Constraint mit SQL-Bind-Parametern (`?`) statt Literalwerten generiert (Ursache: `sql\`${value}\``interpoliert einen JS-Wert als Parameter, nicht als Literal) — SQLite akzeptiert keine Parameter in`CHECK`-Definitionen. Behoben durch `sql.raw(...)` für die Werteliste.

## Geänderte Dateien

**Neu (ursprünglicher Commit):** `backend/src/database/schema/{addresses,specialties,doctors,medicalFacilities,doctorSpecialties,doctorFacilityAssignments}.ts`, `backend/src/database/migrations/0001_amused_wild_pack.sql`, `backend/src/database/migrations/meta/0001_snapshot.json`, `backend/tests/integration/masterData.test.ts`, `docs/fortschritt/HC-02-Schema.md`.
**Geändert (ursprünglicher Commit):** `backend/src/database/schema/index.ts` (neue Tabellen exportiert), `backend/src/services/id.ts` (Kommentar aktualisiert), `backend/src/database/migrations/meta/_journal.json` (neuer Migrationseintrag), `docs/ENTSCHEIDUNGEN.md` (ADR-010 „Angenommen"), `docs/ROADMAP.md` (HC-02.2/.3 erledigt), `docs/ARCHITEKTUR.md` (Stammdatenmodul-Stand aktualisiert), `docs/TESTPLAN.md` (Tests als umgesetzt markiert), `docs/RISIKEN.md` (Risiken 16–18 aktualisiert), `_FORTSCHRITT.md`.
**Geändert (nachträgliche Verifikation, kein Schema-/Migrationseingriff):** `backend/src/database/schema/{doctors,doctorSpecialties,specialties}.ts` (nur Prettier-Formatierung, keine inhaltliche Änderung), `backend/tests/integration/masterData.test.ts` (4 ergänzte Tests), `docs/specs/Stammdaten.md` (Mermaid-ER-Diagramm ergänzt, Tabellenformatierung), `docs/fortschritt/HC-02-Schema.md` (dieser Bericht).

## Restrisiken

- Risiken 15 (historische Datenverfälschung), 16 (Dubletten/Merge-Funktion), 17 (Freitextlänge, bewusst nicht begrenzt) bleiben offen, siehe `docs/RISIKEN.md`.
- Risiko 18 (Arzt-Einrichtungs-Historie) teilweise adressiert: Primärkennzeichnung jetzt Constraint-gesichert, Überschneidungsvalidierung weiterhin offen (Anwendungslogik, HC-02.4/HC-04).
- Die drei dokumentierten Abweichungen von HC-02.1 (`phone`/`email` an `doctors`, `ui_color`, persistiertes `display_name`) gelten als bestätigt (siehe „Nachträgliche Verifikation" oben) — offen bleibt nur, wie `display_name` synchron zu `title`/`first_name`/`last_name` gehalten wird, sobald eine API existiert (HC-02.4/HC-04).
- `docs/specs/Stammdaten.md` wurde nicht rückwirkend an die tatsächliche `doctors`-Struktur angepasst (nicht Teil dieses Auftrags) — Diskrepanz ist hier und im Schema-Kommentar dokumentiert, sollte aber vor HC-02.4 bereinigt werden, damit beide Dokumente konsistent bleiben.

## Bestätigung

Keine API implementiert. Keine Benutzeroberfläche implementiert. Keine Geschäftslogik implementiert (nur Schema, Migration, Constraints, Tests). Keine Paperless-Anbindung. Keine Arztbesuche. Keine Medikamente. HC-02.3 (im ursprünglichen Roadmap-Stand als separater Punkt geführt) ist durch dieselbe Migration miterledigt, siehe `docs/ROADMAP.md`. HC-02.4 (Datenzugriffsschicht) ist **nicht** begonnen.

## Commit-Status

Committed, siehe Abschlussbericht für die Commit-ID.
