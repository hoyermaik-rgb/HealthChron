# Medizinische Stammdaten

## Status

Spezifiziert, noch nicht implementiert. Kein Datenbankschema, keine Migration, keine API, keine Benutzeroberfläche.

## Zugehöriger Roadmap-Schritt

HC-02 — Medizinische Stammdaten (`docs/ROADMAP.md`). Diese Spezifikation ist die Grundlage für HC-02.2 (Datenbankschema), HC-02.3 (Migrationen) und HC-02.4 (zentrale Datenzugriffsschicht). Backend-CRUD-Endpunkte und Benutzeroberfläche folgen erst in HC-04 — Ärzte und Einrichtungen.

## Ziel

Fachliche und technische Grundlage für die Verwaltung von Ärzten, medizinischen Einrichtungen, Fachrichtungen, Adressen sowie der Zuordnung zwischen Ärzten und Einrichtungen. Ergebnis dieses Schritts ist ausschließlich diese Spezifikation als Entscheidungsgrundlage für die spätere Implementierung.

## Begriffe und Abgrenzung

- **Arzt** — eine natürliche Person, die medizinische Leistungen erbringt und in mindestens einer Einrichtung tätig ist oder war.
- **Medizinische Einrichtung** — eine Organisation oder ein Ort, an dem medizinische Leistungen erbracht werden (Praxis, Klinik, Labor, Apotheke und Ähnliches).
- **Fachrichtung** — eine normalisierte, wiederverwendbare fachliche Kategorie (zum Beispiel Orthopädie). Keine Diagnose, keine medizinische Bewertung.
- **Zuordnung** (`doctor_facility_assignments`) — die zeitlich begrenzte Tätigkeit eines Arztes an einer Einrichtung.
- **Adresse** — ein eigenständiges, wiederverwendbares Objekt für postalische Anschriften.

Diese Spezifikation grenzt bewusst ab: Ärzte und Einrichtungen sind Stammdaten, die von späteren fachlichen Ereignissen (Arztbesuche, Medikamente) referenziert werden, aber selbst keine Ereignisse sind.

## Fachobjekte

1. Arzt (`doctors`)
2. Medizinische Einrichtung (`medical_facilities`)
3. Fachrichtung (`specialties`)
4. Adresse (`addresses`)
5. Arzt-Fachrichtungs-Zuordnung (`doctor_specialties`)
6. Arzt-Einrichtungs-Zuordnung (`doctor_facility_assignments`)

**Entscheidung zu Dokumenttypen:** Der Auftrag nennt „optionale Dokumenttypen beziehungsweise medizinische Kategorien" (Arztbrief, Befund, Laborbericht, Rechnung, Rezept, Medikamentenplan, Überweisung, Verordnung) als möglichen Scope-Punkt von HC-02. Diese Spezifikation modelliert Dokumenttypen **nicht** als eigenes Fachobjekt. Begründung: Dokumenttypen sind ausschließlich im Kontext von Paperless-Dokumenten sinnvoll (Verknüpfung Dokument ↔ Arztbesuch, HC-08), es gibt in HC-02 keinen unmittelbaren Stammdatenbedarf dafür — weder Ärzte noch Einrichtungen noch Fachrichtungen referenzieren einen Dokumenttyp. Dokumenttypen werden fachlich erst zusammen mit der Paperless-ngx-Integration (HC-08, `docs/specs/Dokumente.md`) spezifiziert und implementiert.

## Fachliche Anforderungen

- Ein Arzt kann mehreren Fachrichtungen und mehreren Einrichtungen gleichzeitig zugeordnet sein.
- Ein Arzt kann im Zeitverlauf die Einrichtung oder die Fachrichtung wechseln; frühere Zuordnungen bleiben nachvollziehbar (siehe „Archivierung und Löschung").
- Ein Titel ist optional. Vor- und Nachname bleiben getrennte, eigenständige Felder und werden nicht zu einem einzigen Feld verschmolzen (siehe „Datenmodell — doctors").
- Ein Anzeigename ist möglich, aber kein eigenständig gepflegtes Feld (siehe „Datenmodell — doctors", Abschnitt Anzeigename).
- Freitextnotizen an Arzt und Einrichtung sind ausdrücklich kein Ersatz für eine unkontrollierte Ablage kompletter Befunde oder Diagnosen. Sie dienen ausschließlich kurzen organisatorischen Hinweisen.
- Einrichtungstypen werden aus einer kontrollierten technischen Werteliste gewählt, nicht als beliebiger Freitext gespeichert (siehe „Datenmodell — medical_facilities").
- Fachrichtungen sind normalisiert und wiederverwendbar; es werden keine Fachrichtungen erfunden, die nicht in `docs/PROJEKT.md` oder allgemein anerkannten medizinischen Fachgebietsbezeichnungen begründet sind.
- Das Adressmodell muss für eine spätere Entfernungsberechnung (HC-06 — Fahrten und Kosten) geeignet sein, ohne dass Koordinaten zwingend vorausgesetzt werden.
- Kontaktdaten (Telefon, E-Mail, Website) werden zunächst als direkte, einfache Felder an Einrichtung und Zuordnung gepflegt, keine eigene Kontaktstruktur (siehe „Datenmodell", Abschnitt zu `contact_methods`).

## Datenmodell

Keine SQL-Migration, keine Drizzle-Schemadatei. Dieser Abschnitt ist ein Entwurf für HC-02.2.

### ID- und Zeitstrategie

- Primärschlüssel aller hier spezifizierten Tabellen: **UUIDv7 als TEXT**, erzeugt über die bereits in HC-01 etablierte `backend/src/services/id.ts`. Bislang nur für die technischen Tabellen `settings`/`audit_log` verwendet; diese Spezifikation bestätigt dieselbe Strategie für fachliche Stammdaten (siehe ADR-010 unten).
- Technische Zeitstempel `created_at`/`updated_at`/optional `archived_at`: ISO-8601 in UTC als TEXT, wie in `backend/src/services/time.ts` (HC-01), keine neue Zeitbibliothek.
- Reine Datumswerte (`valid_from`, `valid_until`): ISO-8601-Datum **ohne** Uhrzeit- und Zeitzonenanteil (`YYYY-MM-DD`), da es sich um fachliche Kalendertage handelt, keine Zeitpunkte (siehe ADR-006, „Kalenderdaten ohne Uhrzeit werden von Zeitpunkten mit Uhrzeit getrennt behandelt").
- Offene Intervalle: `valid_until = NULL` bedeutet „weiterhin gültig, kein bekanntes Ende". `valid_from` ist immer gesetzt, eine offene Vergangenheit gibt es nicht.
- Validierungsregel: Ist `valid_until` gesetzt, muss `valid_until >= valid_from` gelten.

### doctors

| Aspekt                   | Festlegung                                                                                                                                                                                                                               |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Zweck                    | Stammdatensatz für einen Arzt als Person.                                                                                                                                                                                                |
| Primärschlüssel          | `id` (UUIDv7, TEXT)                                                                                                                                                                                                                      |
| Fachlich wichtige Felder | `title` (optional), `first_name` (Pflicht), `last_name` (Pflicht), `specialty` **nicht** als Spalte (siehe unten), `notes` (optional), `active` (Pflicht, Default `true`), `created_at`/`updated_at` (Pflicht), `archived_at` (optional) |
| Eindeutigkeitsregeln     | Keine harte Datenbank-Eindeutigkeit über Namen. Namensgleichheit ist ein erwarteter Realfall (siehe „Dubletten und Zusammenführung"), keine Unique-Constraint auf Namen.                                                                 |
| Fremdschlüssel           | Keiner direkt. Fachrichtungen und Einrichtungen laufen über `doctor_specialties` und `doctor_facility_assignments`.                                                                                                                      |
| Archivierungsstrategie   | `archived_at` gesetzt statt `DELETE`. Archivierte Ärzte bleiben in bestehenden Zuordnungen sichtbar, werden bei neuen Zuordnungen nicht mehr vorgeschlagen.                                                                              |
| Spätere Beziehungen      | Arztbesuche (HC-05), verschreibender Arzt bei Medikamenten (HC-07), Audit-Log-Referenzen (fachliches Audit-Logging, siehe „Hinweis zur Abgrenzung von HC-03" in `docs/ROADMAP.md`).                                                                                                                                      |
| Offene Fragen            | Soll `title` strukturiert (Auswahlliste) oder Freitext sein? Empfehlung: Freitext, da akademische Titel in der Praxis stark variieren (siehe Dublettenfall „Titel einmal vorhanden, einmal nicht").                                      |

**Abweichung vom Auftrag, bewusst dokumentiert:** Der Auftrag listet `specialty_id` als einzelne Spalte an `doctors`, verlangt in Abschnitt 6 zugleich aber ausdrücklich „Ein Arzt kann mehrere Fachrichtungen haben" sowie „primäre und zusätzliche Fachrichtung" (Abschnitt 8) und schlägt in Abschnitt 18 selbst eine `doctor_specialties`-Verknüpfungstabelle vor. Eine einzelne `specialty_id`-Spalte kann keine Mehrfachzuordnung abbilden. Diese Spezifikation verzichtet daher bewusst auf eine flache `specialty_id`-Spalte an `doctors` und bildet Fachrichtungen ausschließlich über `doctor_specialties` ab, mit `is_primary` zur Kennzeichnung der primären Fachrichtung — analog zum bereits vorgegebenen `is_primary`-Muster bei `doctor_facility_assignments`. Diese Auflösung des Widerspruchs im Auftrag wird hier offen benannt statt stillschweigend entschieden.

**Anzeigename:** `display_name` wird **nicht** als eigene, eigenständig gepflegte Spalte geführt. Ein persistiertes Anzeigenamensfeld liefe Gefahr, gegenüber `title`/`first_name`/`last_name` zu veralten, sobald diese geändert werden, ohne dass der Anzeigename mitgeführt wird. Stattdessen wird ein Anzeigename bei Bedarf aus `title`, `first_name` und `last_name` abgeleitet (spätere Implementierung, zum Beispiel als reine Ableitungsfunktion analog zu den bestehenden `backend/src/services/`-Helfern aus HC-01). Das erfüllt die Vorgabe „Ein berechneter Anzeigename darf möglich sein", ohne ein zusätzliches, potenziell inkonsistentes Datenfeld einzuführen.

### medical_facilities

| Aspekt                   | Festlegung                                                                                                                                                                                                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Zweck                    | Stammdatensatz für eine medizinische Einrichtung.                                                                                                                                                                                                                                           |
| Primärschlüssel          | `id` (UUIDv7, TEXT)                                                                                                                                                                                                                                                                         |
| Fachlich wichtige Felder | `name` (Pflicht), `facility_type` (Pflicht, Werteliste, siehe unten), `address_id` (optional FK), `phone`/`email`/`website` (optional), `notes` (optional), `active` (Pflicht, Default `true`), `created_at`/`updated_at` (Pflicht), `archived_at` (optional)                               |
| Eindeutigkeitsregeln     | Keine harte Eindeutigkeit über den Namen. Umzug, Umbenennung und mehrere Standorte sind erwartbare Dublettenfälle (siehe „Dubletten und Zusammenführung").                                                                                                                                  |
| Fremdschlüssel           | `address_id → addresses.id` (optional, eine Einrichtung kann zunächst ohne erfasste Adresse angelegt werden).                                                                                                                                                                               |
| Archivierungsstrategie   | Wie bei `doctors`: `archived_at` statt `DELETE`.                                                                                                                                                                                                                                            |
| Spätere Beziehungen      | Arztbesuche (HC-05), Apotheken bei Medikamenten (HC-07, optional), Paperless-Dokumente indirekt über Arztbesuch (HC-08).                                                                                                                                                                    |
| Offene Fragen            | Soll eine Einrichtung mehrere Adressen (mehrere Standorte derselben Organisation) haben können? In dieser Spezifikation zunächst nein (1:0..1 über `address_id`); mehrere Standorte werden vorerst als mehrere Einrichtungsdatensätze behandelt. Muss vor HC-04 endgültig bestätigt werden. |

**Einrichtungstypen — Werteliste statt Freitext, statt Referenztabelle:** `facility_type` wird als kontrollierte technische Werteliste geführt (technisch zum Beispiel als TypeScript-Union plus `CHECK`-Constraint), nicht als beliebiger Freitext und ohne eigene `facility_types`-Tabelle:

```text
arztpraxis
gemeinschaftspraxis
medizinisches_versorgungszentrum
krankenhaus
klinik
labor
radiologie
physiotherapie
apotheke
reha_einrichtung
sonstige
```

Begründung: Der Wertebereich ist fachlich begrenzt und ändert sich selten; anders als bei Ärzten oder Einrichtungen selbst gibt es keinen Bedarf, dass Nutzer eigene Einrichtungstypen anlegen oder pflegen. Eine feste Werteliste vermeidet unkontrollierten Freitext, ohne die Übermodellierung einer zusätzlichen, praktisch statischen Referenztabelle einzuführen (`facility_types` wird deshalb **nicht** angelegt). Sollte sich der Bedarf ändern, bleibt eine spätere Migration auf eine Referenztabelle möglich, da die gespeicherten Textwerte stabil sind.

### specialties

| Aspekt                   | Festlegung                                                                                                                                                                                                                                           |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Zweck                    | Normalisierte, wiederverwendbare Fachrichtungen.                                                                                                                                                                                                     |
| Primärschlüssel          | `id` (UUIDv7, TEXT)                                                                                                                                                                                                                                  |
| Fachlich wichtige Felder | `name` (Pflicht, Anzeigename, zum Beispiel „Orthopädie"), `normalized_name` (Pflicht, technisch normalisiert: klein geschrieben, getrimmt), `description` (optional), `active` (Pflicht, Default `true`), `created_at`/`updated_at` (Pflicht)        |
| Eindeutigkeitsregeln     | `normalized_name` UNIQUE als harte Datenbank-Constraint. Fachrichtungen sind — anders als Ärzte oder Einrichtungen — ein bewusst kontrolliertes, wiederverwendbares Vokabular ohne natürliche Namensdubletten.                                       |
| Fremdschlüssel           | Keiner.                                                                                                                                                                                                                                              |
| Archivierungsstrategie   | Kein `archived_at`. Ein `active`-Flag genügt: Fachrichtungen haben keinen Personenbezug und werden praktisch nie gelöscht, nur gelegentlich deaktiviert. Deaktivierte Fachrichtungen bleiben über bestehende `doctor_specialties`-Einträge sichtbar. |
| Spätere Beziehungen      | Keine über HC-02 hinaus in der Kern-Domäne; Verwaltungsoberfläche folgt in HC-04.                                                                                                                                                                    |
| Offene Fragen            | Genügt einfache Kleinschreibung plus Trimmen zur Normalisierung, oder sind deutsche Umlaute/Sonderzeichen gesondert zu behandeln?                                                                                                                    |

Beispiele (rein generisch, keine erschöpfende Liste): `Allgemeinmedizin`, `Orthopädie`, `Radiologie`, `Kardiologie`.

### doctor_specialties

| Aspekt                   | Festlegung                                                                                                                                                                                                                                                      |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Zweck                    | Many-to-many-Zuordnung Arzt zu Fachrichtung inklusive Primärkennzeichnung.                                                                                                                                                                                      |
| Primärschlüssel          | `id` (UUIDv7, TEXT) — bewusst ein eigener Surrogatschlüssel statt eines zusammengesetzten Schlüssels aus `doctor_id`/`specialty_id`, damit eine spätere Erweiterung (zum Beispiel um einen Gültigkeitszeitraum) ohne Bruch des Primärschlüssels möglich bleibt. |
| Fachlich wichtige Felder | `doctor_id` (Pflicht, FK), `specialty_id` (Pflicht, FK), `is_primary` (Pflicht, boolean, Default `false`), `created_at` (Pflicht)                                                                                                                               |
| Eindeutigkeitsregeln     | `UNIQUE(doctor_id, specialty_id)` — keine doppelte Zuordnung derselben Fachrichtung. Höchstens eine Zeile mit `is_primary = true` pro `doctor_id` (siehe „Offene Fragen").                                                                                      |
| Fremdschlüssel           | `doctor_id → doctors.id`, `specialty_id → specialties.id`                                                                                                                                                                                                       |
| Archivierungsstrategie   | Kein eigenes Archivierungsfeld. Die Zuordnung selbst ist eine reine Verknüpfung ohne eigene fachliche Historie und darf bei Bedarf hart gelöscht werden. Die fachliche Historie liegt bei `doctors`/`specialties` selbst, nicht bei dieser Verknüpfung.         |
| Spätere Beziehungen      | Keine über HC-02 hinaus.                                                                                                                                                                                                                                        |
| Offene Fragen            | Soll `is_primary` per Datenbank-Constraint (partial unique index auf `doctor_id WHERE is_primary`) erzwungen werden, oder genügt Anwendungslogik? Konkrete technische Umsetzung erst in HC-02.2.                                                                |

### addresses

| Aspekt                   | Festlegung                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Zweck                    | Eigenständiges, wiederverwendbares Adressobjekt.                                                                                                                                                                                                                                                                                                              |
| Primärschlüssel          | `id` (UUIDv7, TEXT)                                                                                                                                                                                                                                                                                                                                           |
| Fachlich wichtige Felder | `street` (Pflicht), `house_number` (Pflicht, **TEXT**, nicht numerisch — siehe unten), `postal_code` (Pflicht, **TEXT**), `city` (Pflicht), `country_code` (Pflicht, ISO-3166-1 alpha-2), `additional_information` (optional), `latitude`/`longitude` (beide optional, nullable), `created_at`/`updated_at` (Pflicht)                                         |
| Eindeutigkeitsregeln     | Keine. Adressen werden in HC-02 nicht global dedupliziert; jede Einrichtung referenziert ihre eigene Adresszeile.                                                                                                                                                                                                                                             |
| Fremdschlüssel           | Keiner eigenständig; wird von `medical_facilities.address_id` referenziert.                                                                                                                                                                                                                                                                                   |
| Archivierungsstrategie   | Kein eigenes `archived_at`. Eine Adresse gilt nicht selbst als „aktiv" oder „archiviert" — das steuert die referenzierende Einrichtung. Wichtig: Bei einer Adressänderung wird die bestehende Zeile nicht überschrieben, sondern eine **neue** `addresses`-Zeile angelegt und `medical_facilities.address_id` umgehängt (siehe unten, historischer Snapshot). |
| Spätere Beziehungen      | Entfernungsberechnung für Fahrten (HC-06), möglicher historischer Adress-Snapshot für Arztbesuche (HC-05, offen).                                                                                                                                                                                                                                             |
| Offene Fragen            | Geocoding-Strategie (welcher Dienst, wann, wie kontrolliert) bleibt für eine spätere Phase offen.                                                                                                                                                                                                                                                             |

**Verbindliche Überlegungen (aus dem Auftrag übernommen und bestätigt):**

- Koordinaten sind nicht Pflicht und werden nicht automatisch ergänzt. Keine externe Geocoding-Abhängigkeit wird in HC-02 eingeführt.
- `postal_code` wird als TEXT geführt (führende Nullen, internationale Formate), nicht als Zahl.
- `house_number` wird als TEXT geführt (Werte wie „12b" oder „3-5" sind gültig), nicht als Zahl.
- `country_code` erhält keinen fest verdrahteten Standardwert in der Datenbank. „Deutschland" (`DE`) kann später ein reiner **UI-Vorschlagswert** sein, aber kein irreversibler Datenbank-Default.
- Adressänderungen einer Einrichtung dürfen frühere Arztbesuche später nicht verfälschen. Da Arztbesuche in HC-02 noch nicht existieren, wird dieser Punkt hier nur als Anforderung an eine spätere Phase festgehalten (siehe „Sonderfälle" und Risiko „Verfälschung historischer Daten durch Stammdatenänderung"): Ein möglicher historischer Adress-Snapshot am künftigen Arztbesuch ist eine offene Frage für HC-05, nicht Teil dieser Spezifikation.

### doctor_facility_assignments

| Aspekt                   | Festlegung                                                                                                                                                                                                                                                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Zweck                    | Zeitlich begrenzte Zuordnung eines Arztes zu einer Einrichtung.                                                                                                                                                                                                                                                                                         |
| Primärschlüssel          | `id` (UUIDv7, TEXT)                                                                                                                                                                                                                                                                                                                                     |
| Fachlich wichtige Felder | `doctor_id` (Pflicht, FK), `facility_id` (Pflicht, FK), `is_primary` (Pflicht, boolean, Default `false`), `valid_from` (Pflicht, reines Datum), `valid_until` (optional, reines Datum, `NULL` = weiterhin gültig), `phone`/`email` (optional, abweichend von den Einrichtungskontaktdaten), `notes` (optional), `created_at`/`updated_at` (Pflicht)     |
| Eindeutigkeitsregeln     | Keine sich exakt überlappende, identische offene Zuordnung (gleiche `doctor_id`+`facility_id` mit überlappendem Zeitraum) — Überschneidungsprüfung ist Anwendungslogik, da SQLite Bereichsüberlappungen nicht als einfache `UNIQUE`-Constraint abbilden kann. Höchstens eine aktive (`valid_until IS NULL`) Zuordnung mit `is_primary = true` pro Arzt. |
| Fremdschlüssel           | `doctor_id → doctors.id`, `facility_id → medical_facilities.id`                                                                                                                                                                                                                                                                                         |
| Archivierungsstrategie   | Eine Zuordnung wird durch Setzen von `valid_until` beendet, nicht gelöscht — das ist bereits die Archivierung dieser Tabelle. Physisches Löschen nur, wenn eine Zuordnung irrtümlich angelegt wurde (`valid_from` liegt in der Zukunft oder die Zuordnung ist taggleich und bislang unbenutzt).                                                         |
| Spätere Beziehungen      | Ein künftiger Arztbesuch (HC-05) könnte statt auf `doctor_id`/`facility_id` direkt auf eine konkrete Zuordnung verweisen, um die zum Zeitpunkt gültige Kombination korrekt zu historisieren — offene Frage für HC-05, nicht Teil dieser Spezifikation.                                                                                                  |
| Offene Fragen            | Siehe oben: Constraint-Erzwingung von `is_primary`, technische Umsetzung der Überschneidungsprüfung.                                                                                                                                                                                                                                                    |

### Bewusst nicht angelegte Tabellen

- **`contact_methods`** — nicht angelegt. Telefon, E-Mail und Website werden zunächst als direkte Felder an `medical_facilities` und `doctor_facility_assignments` geführt (siehe Auftrag Abschnitt 11, „direkt an der Einrichtung" beziehungsweise „an der Arzt-Einrichtungs-Zuordnung"). Mehrere Telefonnummern, Typen (Praxis/Fax/Mobil) und Durchwahlen sind ein realer, aber noch nicht akuter Bedarf; eine eigene Kontaktstruktur wird erst eingeführt, wenn ein konkreter Anwendungsfall das erfordert, um Übermodellierung zu vermeiden. Als offene Frage festgehalten.
- **`facility_types`** — nicht angelegt, siehe Begründung oben bei `medical_facilities`.

## Beziehungen

- Arzt ↔ Fachrichtung: many-to-many über `doctor_specialties`, mit `is_primary`-Kennzeichnung.
- Arzt ↔ Einrichtung: many-to-many über `doctor_facility_assignments`, zeitlich gültigkeitsbasiert, mit `is_primary`-Kennzeichnung.
- Einrichtung → Adresse: 1:0..1 über `medical_facilities.address_id`.
- (Später, nicht Teil dieser Spezifikation) Arztbesuch → Arzt, Arztbesuch → Einrichtung beziehungsweise Arztbesuch → Zuordnung.

```mermaid
erDiagram
    ADDRESSES ||--o{ MEDICAL_FACILITIES : address
    DOCTORS ||--o{ DOCTOR_SPECIALTIES : has
    SPECIALTIES ||--o{ DOCTOR_SPECIALTIES : assigned
    DOCTORS ||--o{ DOCTOR_FACILITY_ASSIGNMENTS : works_at
    MEDICAL_FACILITIES ||--o{ DOCTOR_FACILITY_ASSIGNMENTS : includes
```

## Pflichtfelder und optionale Felder

| Tabelle                       | Pflichtfelder                                                                                     | Optionale Felder                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `doctors`                     | `id`, `first_name`, `last_name`, `active`, `created_at`, `updated_at`                             | `title`, `notes`, `archived_at`                                   |
| `medical_facilities`          | `id`, `name`, `facility_type`, `active`, `created_at`, `updated_at`                               | `address_id`, `phone`, `email`, `website`, `notes`, `archived_at` |
| `specialties`                 | `id`, `name`, `normalized_name`, `active`, `created_at`, `updated_at`                             | `description`                                                     |
| `doctor_specialties`          | `id`, `doctor_id`, `specialty_id`, `is_primary`, `created_at`                                     | —                                                                 |
| `addresses`                   | `id`, `street`, `house_number`, `postal_code`, `city`, `country_code`, `created_at`, `updated_at` | `additional_information`, `latitude`, `longitude`                 |
| `doctor_facility_assignments` | `id`, `doctor_id`, `facility_id`, `is_primary`, `valid_from`, `created_at`, `updated_at`          | `valid_until`, `phone`, `email`, `notes`                          |

## Validierungsregeln

- `first_name`, `last_name` an `doctors` dürfen nicht leer sein.
- `name` an `medical_facilities` und `specialties` darf nicht leer sein.
- `facility_type` muss ein Wert aus der festgelegten Werteliste sein, kein Freitext.
- `specialties.normalized_name` muss eindeutig sein; keine automatische medizinische Interpretation oder Erfindung neuer Fachrichtungen durch die Anwendung.
- E-Mail-Felder (an Einrichtung und Zuordnung) werden auf ein plausibles Format geprüft (Syntaxprüfung), nicht auf tatsächliche Zustellbarkeit.
- `postal_code` und `house_number` werden als Text behandelt, ohne erzwungenes Zahlenformat.
- `doctor_facility_assignments.valid_until`, falls gesetzt, muss größer oder gleich `valid_from` sein.
- Höchstens eine `is_primary = true`-Zeile pro Arzt in `doctor_specialties` und höchstens eine aktive `is_primary = true`-Zeile pro Arzt in `doctor_facility_assignments`.
- Freitextfelder (`notes`) erhalten in der späteren Migration eine großzügig bemessene, aber begrenzte maximale Länge, um eine unkontrollierte Ablage vollständiger Befunde zu erschweren. Der konkrete Grenzwert wird erst in HC-02.2 festgelegt.

## Dubletten und Zusammenführung

**Mögliche Dublettenfälle bei Ärzten:**

- gleicher Nachname und gleiche Einrichtung
- Schreibvarianten des Namens
- akademischer Titel einmal vorhanden, einmal nicht
- dieselbe Person mit mehreren erfassten Fachrichtungen als vermeintlich unterschiedliche Datensätze
- Namensänderung (zum Beispiel durch Heirat)

**Mögliche Dublettenfälle bei Einrichtungen:**

- gleiche Einrichtung mit abweichender Schreibweise
- Abkürzung gegenüber vollständigem Namen
- mehrere Standorte derselben Organisation
- Umzug
- Zusammenschluss oder Umbenennung

**Regeln (für alle Stammdatenobjekte):**

- Keine automatische Zusammenführung ohne Nutzerbestätigung.
- Dubletten werden nur als Hinweis gemeldet, nicht automatisch bereinigt.
- Eine Zusammenführung erfolgt später transaktional (siehe ADR-006, Transaktionsregeln).
- Bei einer Zusammenführung müssen alle Beziehungen (Zuordnungen, künftig auch Arztbesuche, Medikamente) auf das verbleibende Objekt umgebogen werden.
- Eine Zusammenführung muss auditierbar sein (siehe „Audit-Anforderungen").
- Originalinformationen dürfen bei einer Zusammenführung nicht stillschweigend verloren gehen.

In HC-02 wird noch keine Merge-Funktion implementiert; diese Regeln sind Vorgaben für eine spätere Implementierung.

## Archivierung und Löschung

- Stammdaten mit späteren fachlichen Beziehungen werden grundsätzlich archiviert (`archived_at` gesetzt), nicht physisch gelöscht. Das gilt für `doctors` und `medical_facilities`.
- Verknüpfte Ärzte und Einrichtungen dürfen nicht physisch gelöscht werden, solange Zuordnungen oder spätere fachliche Beziehungen (Arztbesuche, Medikamente) auf sie verweisen.
- Archivierte Datensätze bleiben in bestehenden (auch künftigen) Zuordnungen und Arztbesuchen sichtbar.
- Archivierte Datensätze werden bei neuen Zuordnungen standardmäßig nicht mehr zur Auswahl angeboten.
- Falsch angelegte, noch völlig unbenutzte Datensätze (keine Zuordnung, keine Referenz) dürfen physisch gelöscht werden.
- Jede physische Löschung benötigt vorab eine technische Prüfung auf bestehende Abhängigkeiten (Zuordnungen, Fremdschlüsselreferenzen).
- `doctor_facility_assignments` wird durch Setzen von `valid_until` beendet — das ist die Archivierung dieser Tabelle, siehe „Datenmodell".
- `doctor_specialties` als reine Verknüpfungstabelle ohne eigene Historie darf hart gelöscht werden.

Die endgültige Löschlogik (Prüfungen, Fehlermeldungen, Berechtigungen) wird erst in HC-02.2 ff. implementiert.

## Suche und Sortierung

Spätere Suche (Implementierung in HC-04) muss mindestens ermöglichen:

**Ärzte:** Nachname, Vorname, Anzeigename, Fachrichtung, Einrichtung, Ort (über Einrichtung/Adresse).

**Einrichtungen:** Name, Einrichtungstyp, Ort, Postleitzahl, zugeordnete Ärzte.

**Sortierung:** alphabetisch, zuletzt geändert (`updated_at`), aktiv vor archiviert, Fachrichtung, Ort.

Eine SQLite-basierte Suche (indexierte Spalten, `LIKE`-Abfragen über die zentrale Datenzugriffsschicht) genügt zunächst als vorgesehene Richtung. Keine Volltextsuchmaschine in diesem Schritt.

## Datenschutz und Sicherheit

Gilt ergänzend zu `docs/SICHERHEIT.md`:

- Keine Stammdaten (Namen, Adressen, Kontaktdaten) in technischen Standardlogs.
- Keine vollständigen Datensätze in Fehlermeldungen an das Frontend (wie bereits in HC-01 über den zentralen Fehler-Handler umgesetzt).
- Freitextfelder (`notes`) besonders zurückhaltend behandeln: keine Gesundheitsdiagnosen, keine vertraulichen medizinischen Inhalte als Ersatz für Dokumente in Paperless-ngx.
- Diese Tabellen enthalten selbst keine Gesundheitsdaten im engeren Sinn (keine Diagnosen, keine Medikamente, keine Laborwerte) — das ist eine bewusste Scope-Grenze dieses Schritts.
- Export und Backup (spätere Phasen HC-10/HC-11) müssen archivierte Stammdatensätze einschließen, nicht nur aktive.

## Audit-Anforderungen

Änderungen an Stammdaten müssen später auditierbar sein. Das Audit speichert Aktion und technische Referenzen, keine vollständigen Datensätze. Mögliche künftige Audit-Ereignisse (Umsetzung als eigenständiges, cross-cutting Vorhaben nach HC-03.2, auf Basis der bereits in HC-01 angelegten technischen `audit_log`-Tabelle, siehe „Hinweis zur Abgrenzung von HC-03" in `docs/ROADMAP.md`):

```text
doctor.created
doctor.updated
doctor.archived
facility.created
facility.updated
facility.archived
assignment.created
assignment.ended
specialty.created
specialty.updated
```

In HC-02 wird keine Audit-Funktion implementiert. Das fachliche Audit-Konzept für Stammdaten-Ereignisse wird erst umgesetzt, sobald ein `userId` sinnvoll erfasst werden kann (siehe `backend/src/database/schema/auditLog.ts`, Kommentar aus HC-01). Authentifizierung ist mit ADR-007 (`docs/ENTSCHEIDUNGEN.md`) entschieden; `userId` wird konkret verfügbar, sobald `users` mit HC-03.2 existiert.

## Import und Export

Ein eigener Import/Export für Stammdaten ist nicht Bestandteil von HC-02. Zwei Anforderungen werden hier festgehalten, damit sie in späteren Phasen nicht übersehen werden:

- Jeder spätere allgemeine Datenexport (`docs/PROJEKT.md` Abschnitt 5.10, Umsetzung in HC-10) muss Stammdaten einschließlich archivierter Datensätze enthalten.
- Ein manueller Import bestehender Arzt-/Einrichtungslisten (zum Beispiel aus einer Tabelle) ist denkbar, wird aber erst bewertet, wenn ein konkreter Bedarf entsteht. Kein automatischer Import in HC-02.

## Sonderfälle

- Ein Arzt ohne aktuell zugeordnete Einrichtung (freiberuflich, Vertretungsarzt, alle Zuordnungen beendet) muss darstellbar sein — `doctor_facility_assignments` ist keine Pflichtbeziehung für die Existenz eines Arztes.
- Eine Einrichtung ohne aktuell zugeordneten Arzt muss darstellbar sein (zum Beispiel neu angelegt, oder alle Ärzte haben gewechselt).
- Eine Adresse ohne Koordinaten ist der Normalfall, kein Fehlerzustand.
- Eine Adressänderung einer Einrichtung nach Ende einer Zuordnung darf die damalige, historische Situation nicht verändern — relevant erst, sobald Arztbesuche existieren (siehe Risiko „Verfälschung historischer Daten durch Stammdatenänderung").
- Ein archivierter Arzt, der weiterhin in einer aktiven (nicht beendeten) Zuordnung referenziert wird, ist ein inkonsistenter Zustand, der bei Archivierung geprüft werden sollte (offene Frage für HC-02.2/HC-04: blockieren oder nur warnen?).
- Fachrichtungs-Dubletten durch Groß-/Kleinschreibung oder Schreibvarianten werden über `normalized_name` abgefangen, ersetzen aber keine inhaltliche Prüfung ähnlicher, aber tatsächlich unterschiedlicher Fachrichtungen.

## Akzeptanzkriterien

Diese Spezifikation gilt als vollständig, wenn sie von der Nutzerin oder dem Nutzer geprüft und freigegeben ist (siehe `docs/fortschritt/HC-02-Spezifikation.md`, „Nächster Schritt"). Die **spätere Implementierung** (HC-02.2 ff.) gilt als abgeschlossen, wenn:

- Ärzte, Einrichtungen, Fachrichtungen, Adressen und die Arzt-Einrichtungs-Zuordnung strukturiert gespeichert, gelesen und migriert werden können.
- Ein Arzt mehreren Fachrichtungen und mehreren Einrichtungen zugeordnet werden kann, mit korrekt erzwungener Primärkennzeichnung.
- Archivierung statt physischer Löschung für `doctors` und `medical_facilities` funktioniert und automatisiert getestet ist.
- Dubletten erkennbar, aber nicht automatisch zusammengeführt werden.
- Keine Stammdaten in technischen Logs oder ungefilterten Fehlermeldungen erscheinen.
- Keine medizinische Fachlogik (Diagnosen, Medikamente, Arztbesuche) Teil der Implementierung ist.

## Offene Fragen

1. ~~Soll `is_primary` ... per Datenbank-Constraint erzwungen werden, oder genügt Anwendungslogik?~~ **Beantwortet (HC-02.2/HC-02.4):** beides. Datenbank-Constraint (partielle Unique-Indizes, HC-02.2) als harte Absicherung, zusätzlich transaktionale Anwendungslogik in `DoctorSpecialtyRepository`/`DoctorFacilityRepository` (`assign`/`setPrimary`, HC-02.4), die die bisherige primäre Zuordnung vor dem Setzen der neuen zurücksetzt.
2. ~~Überschneidungsprüfung von Zuordnungszeiträumen bei `doctor_facility_assignments`: rein anwendungsseitig oder zusätzlich technisch abgesichert?~~ **Beantwortet (HC-02.4):** bewusst **nicht** geprüft. Der HC-02.4-Auftrag stellt ausdrücklich klar, dass Überschneidungen nicht pauschal verhindert werden dürfen, da parallele Tätigkeiten an mehreren Einrichtungen zulässig sind. Lediglich exakt identische Zuordnungen (gleicher Arzt, gleiche Einrichtung, gleiches `valid_from`) werden abgelehnt.
3. Mehrere Standorte derselben Einrichtung: eigener Datensatz je Standort (aktuelle Annahme) oder spätere 1:n-Adressstruktur?
4. Mehrere/typisierte Kontaktdaten (Fax, Mobil, Durchwahl): erst bei tatsächlichem Bedarf über eine eigene `contact_methods`-Struktur nachrüsten?
5. Soll `title` an `doctors` als Freitext (aktuelle Annahme) oder als strukturierte Auswahlliste geführt werden?
6. Geocoding-Strategie und -Zeitpunkt für `latitude`/`longitude` an `addresses` — bewusst nicht Teil dieses Schritts.
7. Historischer Adress-/Zuordnungs-Snapshot für künftige Arztbesuche (HC-05) — Notwendigkeit und konkrete Umsetzung weiterhin offen, siehe Risiko „Verfälschung historischer Daten durch Stammdatenänderung" in `docs/RISIKEN.md`. **Spannung seit HC-02.4:** `FacilityRepository.replaceAddress` löscht eine nicht mehr referenzierte alte Adresse (expliziter HC-02.4-Auftrag), statt sie wie hier ursprünglich für einen möglichen historischen Snapshot aufzuheben. Da Arztbesuche noch nicht existieren, hat das aktuell keine praktische Auswirkung; ein künftiger Snapshot-Bedarf (HC-05) benötigt ohnehin einen eigenen Mechanismus und keine implizite Aufbewahrung verwaister Adresszeilen.
8. ~~Genügt einfache Kleinschreibung plus Trimmen zur Normalisierung von `specialties.normalized_name` ...?~~ **Beantwortet (HC-02.4):** `normalizeSpecialtyName` (`backend/src/modules/masterData/domain/specialty.ts`) nutzt `toLocaleLowerCase("de-DE")` statt einfacher ASCII-Kleinschreibung, damit deutsche Umlaute korrekt normalisiert werden (siehe `docs/RISIKEN.md`, Risiko 20).
9. Verhalten bei Archivierung eines Arztes mit weiterhin aktiver Zuordnung: blockieren oder nur warnen? **Weiterhin offen nach HC-02.4:** `DoctorRepository.archive` prüft dies bewusst nicht (Archivierung beendet keine bestehenden Zuordnungen); `DoctorFacilityRepository.assign` verhindert lediglich _neue_ Zuordnungen zu bereits archivierten Ärzten/Einrichtungen. Eine Warnung oder Blockade bei aktiven Bestandszuordnungen zum Zeitpunkt der Archivierung selbst ist nicht Teil des HC-02.4-Auftrags und bleibt für HC-04 offen.

## Nicht Bestandteil dieses Schritts

- Arztbesuche, Termine (HC-05)
- Fahrten, Fahrtkosten (HC-06)
- Medikamente, Medikamentenhistorie (HC-07)
- Diagnosen
- Dokumentverknüpfungen, Paperless-API (HC-08)
- Kalender, Zeitleiste (HC-05, HC-09)
- Benutzerverwaltung, Authentifizierung (HC-03)
- Backup und Restore (HC-11)
- Datenbankschema, Migration, Drizzle-Schemadatei (folgt in HC-02.2/HC-02.3)
- API-Endpunkte, Benutzeroberfläche (folgt in HC-04)
- Seed-Daten, Beispieldatenbanken

Arztbesuche und Medikamente werden in dieser Spezifikation ausschließlich als zukünftige, noch nicht modellierte Beziehungen erwähnt (siehe „Datenmodell", Spalten „Spätere Beziehungen").
