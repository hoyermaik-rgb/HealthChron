# HC-02 — Spezifikation medizinischer Stammdaten

## Status

Abgeschlossen (Spezifikation). Implementierung nicht begonnen.

## Ziel

Ausschließlich die fachliche und technische Spezifikation der medizinischen Stammdaten (Ärzte, Einrichtungen, Fachrichtungen, Adressen, Zuordnung Arzt–Einrichtung) erarbeiten. Keine Datenbankmigration, keine API, keine Benutzeroberfläche, keine Produktivimplementierung.

## Ausgangslage

Nach `3f7bbef` (Statuskorrektur HC-01) war der Arbeitsbaum sauber, HC-01 vollständig abgeschlossen und committed (`918da16`). `docs/ROADMAP.md` beschrieb HC-02 bis dahin als breite „Datenbankgrundlage (fachliche Stammdaten)" mit Ärzten, Einrichtungen, Arztbesuchen, Fahrten/Kosten, Medikamenten und Audit-Log gemeinsam in einer Phase — deutlich breiter als der für diesen Auftrag vorgegebene Umfang.

## Geprüfte Dokumente

`docs/PROJEKT.md`, `docs/ROADMAP.md`, `docs/ARCHITEKTUR.md`, `docs/SICHERHEIT.md`, `docs/TESTPLAN.md`, `docs/RISIKEN.md`, `docs/ENTSCHEIDUNGEN.md`, `docs/fortschritt/HC-01.md`, `_FORTSCHRITT.md`, sowie alle zehn bestehenden Dateien unter `docs/specs/` (als Formatvorlage, insbesondere `Arztbesuche.md` und `Medikamente.md`).

## Festgelegter Umfang

HC-02 behandelt ausschließlich:

1. Ärzte
2. Medizinische Einrichtungen
3. Fachrichtungen
4. Kontakt- und Adressdaten
5. Zuordnung von Ärzten zu Einrichtungen

Dokumenttypen wurden geprüft (Auftrag Abschnitt 17) und bewusst **nicht** als Fachobjekt in HC-02 aufgenommen — Begründung siehe `docs/specs/Stammdaten.md`, Abschnitt „Fachobjekte".

## Bewusst ausgeschlossene Funktionen

Arztbesuche, Termine, Fahrten, Fahrtkosten, Medikamente, Diagnosen, Dokumentverknüpfungen, Paperless-API, Kalender, Timeline, Benutzerverwaltung, Authentifizierung, Backup und Restore. Arztbesuche und Medikamente werden in `docs/specs/Stammdaten.md` ausschließlich als zukünftige, noch nicht modellierte Beziehungen erwähnt.

## Spezifizierte Fachobjekte

Arzt, Medizinische Einrichtung, Fachrichtung, Adresse, Arzt-Fachrichtungs-Zuordnung, Arzt-Einrichtungs-Zuordnung — vollständige Feldlisten, Pflicht-/optionale Felder und Begründungen in `docs/specs/Stammdaten.md`.

**Bewusst nicht angelegte Tabellen:** `contact_methods` (Kontaktdaten bleiben zunächst direkte Felder an Einrichtung/Zuordnung) und `facility_types` (Einrichtungstypen bleiben eine technische Werteliste statt einer eigenen Referenztabelle) — Begründung jeweils in der Spezifikation.

**Dokumentierte Abweichung vom Auftragstext:** Der Auftrag listete `specialty_id` als einzelne Spalte an `doctors`, verlangte zugleich aber mehrere Fachrichtungen pro Arzt und schlug selbst eine `doctor_specialties`-Tabelle vor. Dieser Widerspruch wurde aufgelöst, indem `doctors` **keine** `specialty_id`-Spalte erhält; Fachrichtungen laufen ausschließlich über `doctor_specialties` mit `is_primary`-Kennzeichnung. Offen benannt in der Spezifikation statt stillschweigend entschieden.

## Entworfene Beziehungen

- Arzt ↔ Fachrichtung: many-to-many über `doctor_specialties`, mit Primärkennzeichnung.
- Arzt ↔ Einrichtung: many-to-many über `doctor_facility_assignments`, zeitlich gültigkeitsbasiert (`valid_from`/`valid_until`), mit Primärkennzeichnung.
- Einrichtung → Adresse: 1:0..1 über `medical_facilities.address_id`.

## Validierungsregeln

Pflichtfelder je Fachobjekt, `facility_type` nur aus fester Werteliste, `specialties.normalized_name` eindeutig, E-Mail-Syntaxprüfung, `postal_code`/`house_number` als Text, `valid_until >= valid_from`, höchstens eine primäre Fachrichtung/Zuordnung pro Arzt, begrenzte Freitextlänge (Grenzwert erst bei der Migration). Vollständige Liste: `docs/specs/Stammdaten.md`, Abschnitt „Validierungsregeln".

## Archivierungsstrategie

`archived_at` statt `DELETE` für `doctors` und `medical_facilities`; archivierte Datensätze bleiben in bestehenden Zuordnungen sichtbar, werden bei neuen Zuordnungen nicht mehr angeboten. `doctor_facility_assignments` wird durch Setzen von `valid_until` beendet (das ist bereits die Archivierung dieser Tabelle). `doctor_specialties` als reine Verknüpfung darf hart gelöscht werden. Physisches Löschen sonst nur für unbenutzte Fehlanlagen nach expliziter Abhängigkeitsprüfung.

## Dublettenstrategie

Keine harte Datenbank-Eindeutigkeit über Namen bei Ärzten/Einrichtungen (Namensgleichheit ist real). Dubletten werden nur als Hinweis gemeldet, keine automatische Zusammenführung. Eine spätere Zusammenführung läuft transaktional, biegt alle Beziehungen auf das verbleibende Objekt um, ist auditierbar und verliert keine Originalinformationen stillschweigend. Keine Merge-Funktion in HC-02.

## Datenschutz- und Auditanforderungen

Keine Stammdaten in technischen Standardlogs, keine vollständigen Datensätze in Fehlermeldungen, Freitextfelder besonders zurückhaltend (kein Ersatz für Dokumente/Diagnosen). Diese Tabellen enthalten selbst keine Gesundheitsdaten im engeren Sinn. Mögliche künftige Audit-Ereignisse (`doctor.created`, `doctor.updated`, `doctor.archived`, `facility.created`, `facility.updated`, `facility.archived`, `assignment.created`, `assignment.ended`, `specialty.created`, `specialty.updated`) dokumentiert, Umsetzung erst mit HC-03.6 (Audit-Logging), sobald Authentifizierung entschieden ist.

## Roadmap-Abgrenzungen

`docs/ROADMAP.md` HC-02 umbenannt von „Datenbankgrundlage (fachliche Stammdaten)" zu „Medizinische Stammdaten", Checkliste auf Spezifikation/Schema/Migration/Datenzugriffsschicht für Stammdaten verengt (HC-02.1 als erledigt markiert, HC-02.2–.4 offen). Die verschobenen Punkte „Arztbesuche modellieren", „Fahrten und Kosten modellieren", „Medikamente und Historie modellieren" sind als neue Punkte HC-05.8, HC-06.8, HC-07.8 in den jeweils fachlich zuständigen späteren Phasen ergänzt (angehängt, keine bestehende Nummer verschoben). Audit-Log-Modellierung bleibt bei HC-03.6 (existierte dort bereits). Ein erklärender Hinweis-Block wurde am Anfang der Roadmap ergänzt, analog zum bestehenden Nummerierungs-Hinweis.

## Neue Risiken

Vier neue Risiken in `docs/RISIKEN.md` ergänzt (15–18): Verfälschung historischer Daten durch Stammdatenänderung, Dubletten und fehlerhafte Zusammenführung, unstrukturierte Freitextfelder, unklare Arzt-Einrichtungs-Historie. Alle Status „offen", betreffen die spätere Implementierung.

## Neue oder vorgeschlagene ADRs

Ein neuer ADR ergänzt: **ADR-010 — UUIDv7 als Primärschlüsselstrategie für fachliche Stammdaten**, Status „Vorgeschlagen" (nicht „Angenommen", da diese Spezifikation selbst noch der Freigabe bedarf). Die übrigen im Auftrag genannten möglichen ADR-Kandidaten wurden geprüft und bewusst **nicht** als eigene ADR angelegt:

- „Archivierung statt physischer Löschung" — bereits projektweit in `docs/PROJEKT.md`/`docs/ARCHITEKTUR.md` als Löschregel entschieden, hier nur konkret auf Ärzte/Einrichtungen angewendet, keine neue Entscheidung.
- „Historische Snapshots für Arztbesuche" — zu früh, Arztbesuche existieren noch nicht; als offene Frage und Risiko dokumentiert, Entscheidung erst vor HC-05.
- „Normalisierte Kontaktstruktur versus direkte Felder" — lokale Detailentscheidung innerhalb des Stammdatenmoduls (direkte Felder, siehe Spezifikation), betrifft kein weiteres Modul, daher in der Spezifikation entschieden statt als ADR.

## Offene Fragen

Neun offene Fragen in `docs/specs/Stammdaten.md` dokumentiert, unter anderem: Constraint- versus Anwendungslogik-Erzwingung von `is_primary`, Überschneidungsprüfung von Zuordnungszeiträumen, mehrere Standorte einer Einrichtung, mehrere/typisierte Kontaktdaten, Titel als Freitext versus Auswahlliste, Geocoding-Strategie, historischer Adress-Snapshot für künftige Arztbesuche, Normalisierung von Sonderzeichen bei Fachrichtungen, Verhalten bei Archivierung eines Arztes mit aktiver Zuordnung.

## Geänderte Dateien

Neu: `docs/specs/Stammdaten.md`, `docs/fortschritt/HC-02-Spezifikation.md`.
Geändert: `docs/ROADMAP.md` (HC-02 abgegrenzt, HC-05/HC-06/HC-07 ergänzt, neuer Hinweis-Block), `docs/ARCHITEKTUR.md` (Stammdatenmodul ergänzt), `docs/TESTPLAN.md` (geplante HC-02-Tests ergänzt), `docs/RISIKEN.md` (Risiken 15–18 ergänzt), `docs/ENTSCHEIDUNGEN.md` (ADR-010 ergänzt), `_FORTSCHRITT.md` (Status aktualisiert, siehe unten).

## Durchgeführte Prüfungen

Ausschließlich dokumentationsbezogene Prüfungen, da keine Code-Änderung erfolgte:

- `git status --short` vor und nach der Arbeit
- `git diff --check` (keine Whitespace-Fehler)
- `git diff --stat` und `git diff` zur Kontrolle, dass ausschließlich Dokumentationsdateien betroffen sind
- Manuelle Prüfung auf Widersprüche zwischen Auftrag, bestehender Dokumentation und den bereits getroffenen ADR-001 bis ADR-006 (siehe „Dokumentierte Abweichung vom Auftragstext")
- Manuelle Prüfung, dass keine medizinischen personenbezogenen Beispieldaten in der Spezifikation enthalten sind (nur generische Beispiele wie „Orthopädie", „12b")

`npm run lint`/`npm test`/`npm run build`/Migrationstests wurden nicht ausgeführt, da keine Code- oder Schemaänderung vorliegt, die dies erfordern würde.

## Bestätigung

Kein Produktivcode wurde erstellt. Keine Migration wurde erstellt oder verändert. Die HC-02-Implementierung (HC-02.2 ff.) wurde **nicht** begonnen — dieser Bericht dokumentiert ausschließlich die Spezifikation (HC-02.1).

## Restrisiken

Siehe „Neue Risiken" oben (`docs/RISIKEN.md` Risiken 15–18). Zusätzlich: Die Spezifikation enthält bewusste Designentscheidungen (kein `specialty_id` an `doctors`, kein `contact_methods`, kein `facility_types`, kein `display_name`-Feld), die vor der Migration (HC-02.2) noch einmal ausdrücklich vom Nutzer bestätigt werden sollten, da sie vom wörtlichen Auftragstext abweichen beziehungsweise über ihn hinausgehen.

## Nächster Schritt

HC-02-Spezifikation prüfen und freigeben; danach Datenbankschema und Migration umsetzen (HC-02.2 ff.).
