# HealthChron — Architekturentscheidungen

Format pro Entscheidung: Datum, Ausgangslage, betrachtete Optionen, Entscheidung, Begründung, Folgen, spätere Neubewertung. Übernommen aus `docs/PROJEKT.md` Abschnitt 17.

> Stand nach HC-01 (technisches Fundament): ADR-001 bis ADR-006 sind verbindlich entschieden (Status „Angenommen") und als technisches Grundgerüst umgesetzt (siehe `docs/fortschritt/HC-01.md`). ADR-007 bis ADR-009 bleiben bewusst offen, sie betreffen spätere Phasen (HC-03, HC-11, HC-05 — Nummerierung nach `docs/ROADMAP.md`, dort seit HC-01 um eins verschoben gegenüber `docs/PROJEKT.md` Abschnitt 14).
>
> Stand nach HC-03.1 (Authentifizierungs- und Sicherheitskonzept, 2026-07-23): ADR-007 (Authentifizierungsstrategie) ist zusätzlich entschieden (Status „Angenommen"), siehe unten sowie `docs/specs/Authentifizierung.md` und `docs/fortschritt/HC-03.1.md`. ADR-008 und ADR-009 bleiben weiterhin offen.

## ADR-001 — SQLite als produktive Datenbank

- **Datum:** 2026-07-22
- **Ausgangslage:** Erste Version ist Einzelnutzer, ohne hohe Zahl gleichzeitiger Schreibzugriffe.
- **Optionen:** SQLite / PostgreSQL.
- **Entscheidung:** HealthChron verwendet zunächst SQLite als produktive Datenbank.
- **Begründung:**
  - HealthChron ist zunächst eine persönliche Einzelnutzeranwendung.
  - Es ist keine hohe Zahl gleichzeitiger Schreibzugriffe vorgesehen.
  - SQLite reduziert Betriebs- und Wartungsaufwand.
  - Backup und Wiederherstellung einer einzelnen Datenbankdatei sind einfach nachvollziehbar.
  - Die Datenbankschicht soll so aufgebaut werden, dass eine spätere Migration auf PostgreSQL grundsätzlich möglich bleibt.
- **Verbindliche Regel:** Es wird genau eine produktive SQLite-Datenbank für alle strukturierten HealthChron-Daten verwendet. Getrennte fachliche Datenbanken sind nicht zulässig. Eine technisch getrennte Testdatenbank ist erlaubt.
- **Folgen:** Datenzugriffsschicht muss migrationsfähig entworfen werden (siehe ADR-006).
- **Neubewertung:** Eine Migration auf PostgreSQL wird erst geprüft, wenn Mehrbenutzerbetrieb, hohe Parallelität oder eine verteilte Serverarchitektur benötigt werden.
- **Status:** Angenommen

## ADR-002 — Eigenständige Anwendung (keine Integration in SymptoChron)

- **Datum:** 2026-07-22
- **Ausgangslage:** `[[symptochron]]` ist bereits eine produktive, private Gesundheits-App der Familie mit eigenem SecureStore/PIN-System. HealthChron könnte darauf aufbauen oder komplett getrennt bleiben.
- **Optionen:** eigenständige Anwendung / Modul-Integration in SymptoChron.
- **Entscheidung:** HealthChron wird als eigenständige Anwendung entwickelt und nicht als Modul in SymptoChron integriert.
- **Begründung:**
  - HealthChron und SymptoChron haben unterschiedliche fachliche Verantwortlichkeiten.
  - HealthChron verwaltet Dokumentverknüpfungen, Arztbesuche, Fahrten, steuerliche Kosten, Medikamente und eine medizinische Zeitleiste.
  - SymptoChron bleibt für Symptom- und Verlaufsdaten zuständig.
  - Getrennte Anwendungen reduzieren Kopplung und erleichtern Wartung, Tests, Backups und Wiederherstellung.
- **Folgen:** Eine spätere kontrollierte Verbindung über definierte Schnittstellen bleibt möglich, ist aber nicht Teil des aktuellen Umfangs.
- **Neubewertung:** Nur bei explizitem neuem Bedarf für eine Verbindung zwischen beiden Anwendungen.
- **Status:** Angenommen

## ADR-003 — Paperless-ngx als Dokumentensystem

- **Datum:** 2026-07-22
- **Ausgangslage:** Medizinische Originaldokumente sollen nicht doppelt gespeichert werden (Grundprinzip 3 aus `docs/PROJEKT.md`).
- **Optionen:** Paperless-ngx als führendes Dokumentensystem / eigene Dokumentenverwaltung in HealthChron.
- **Entscheidung:** Paperless-ngx bleibt das führende System für medizinische Dokumente, OCR, Volltextsuche und Dokumentdateien. HealthChron speichert keine zweite Kopie der Dokumentdateien.
- **HealthChron speichert ausschließlich:**
  - Paperless-Dokument-ID
  - fachliche Zuordnung
  - Verknüpfung zu Arztbesuchen, Medikamenten oder anderen HealthChron-Datensätzen
  - optionale synchronisierte Metadaten, soweit sie für Anzeige und Suche erforderlich sind
- **Folgen:** Die Paperless-Dokument-ID darf nicht als alleinige fachliche Information verwendet werden. Verknüpfungen müssen nachvollziehbar und auf ungültige beziehungsweise gelöschte Paperless-Dokumente prüfbar sein.
- **Neubewertung:** vor HC-08 (Paperless-ngx-Integration, siehe docs/ROADMAP.md).
- **Status:** Angenommen

## ADR-004 — Betriebsmodell

- **Datum:** 2026-07-22
- **Ausgangslage:** HealthChron verarbeitet hochsensible Gesundheitsdaten und muss lokal betreibbar bleiben (Grundprinzip 1).
- **Optionen:** selbst gehostet / verpflichtender Cloud-Betrieb.
- **Entscheidung:** HealthChron wird als lokal beziehungsweise selbst gehostete Webanwendung entwickelt.
- **Grundregeln:**
  - keine verpflichtenden externen Cloud-Dienste
  - keine externen KI-Dienste für Gesundheitsdaten
  - Zugriff im Produktivbetrieb nur über HTTPS
  - zunächst Einzelnutzerbetrieb
  - keine öffentliche Registrierung
  - keine öffentliche, ungeschützte API
  - Server und Benutzeroberfläche werden fachlich getrennt aufgebaut
  - sensible Daten dürfen nicht in URLs, Logs oder Fehlermeldungen erscheinen
- **Neubewertung:** bei Bedarf für Mehrbenutzerbetrieb (siehe auch ADR-001).
- **Status:** Angenommen

## ADR-005 — Schnittstelle zu Paperless-ngx

- **Datum:** 2026-07-22
- **Ausgangslage:** Anbindung an Paperless-ngx erfordert Zugangsdaten/Tokens, die laut `SICHERHEIT.md` nie im Repository landen dürfen.
- **Optionen:** direkte API-Anbindung mit serverseitigem Secret-Handling / andere Integrationsform.
- **Entscheidung:** Die Verbindung zu Paperless-ngx erfolgt ausschließlich über dessen API.
- **Regeln für Zugangsdaten und Tokens:**
  - niemals im Repository
  - niemals in Frontend-Code
  - niemals in Logs
  - ausschließlich über serverseitige Umgebungsvariablen oder eine vergleichbare Secret-Verwaltung
  - `.env`-Dateien müssen durch `.gitignore` ausgeschlossen sein
  - eine `.env.example` darf nur Platzhalter und keine echten Zugangsdaten enthalten
- **Neubewertung:** vor HC-08 (Paperless-ngx-Integration, siehe docs/ROADMAP.md).
- **Status:** Angenommen

## ADR-006 — Technologieauswahl (Frontend, Backend, Datenzugriff, Tests)

- **Datum:** 2026-07-22
- **Ausgangslage:** Die konkrete Technologieauswahl ist noch nicht frei erfunden festgelegt worden. Es existiert kein `package.json` und kein Produktivcode.
- **Betrachtete Optionen:**

  | Bereich                 | Kandidat                                        | Wartbarkeit                                  | Typensicherheit                                                  | SQLite-Unterstützung            | Migrationsfähigkeit                       | Testbarkeit                                 | Sicherheitsrisiken                                  | Abhängigkeiten          | Langfristige Pflege                     |
  | ----------------------- | ----------------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------- | ------------------------------- | ----------------------------------------- | ------------------------------------------- | --------------------------------------------------- | ----------------------- | --------------------------------------- |
  | Frontend                | React + TypeScript                              | hoch, großes Ökosystem                       | hoch                                                             | n/a                             | n/a                                       | hoch (Testing Library, Vitest)              | gering, sehr verbreitet, viele Sicherheitsupdates   | groß, aber gut gepflegt | sehr wahrscheinlich, großer Marktanteil |
  | Backend                 | Node.js + TypeScript                            | hoch, ein Sprachökosystem für Front-/Backend | hoch                                                             | gut (native und über Libraries) | abhängig von Datenzugriffsschicht         | hoch (Vitest, Supertest-ähnliche API-Tests) | mittel, hängt stark von Abhängigkeitspflege ab      | mittel bis groß         | wahrscheinlich, breite Nutzerbasis      |
  | Datenzugriff            | direkte SQLite-Schicht (z. B. `better-sqlite3`) | mittel, mehr Handarbeit bei Migrationen      | mittel, Typen müssen manuell/über Zusatzwerkzeug gepflegt werden | sehr gut, nativ                 | manuell, erfordert eigene Migrationslogik | mittel, mehr eigener Testaufwand            | gering, wenig Abstraktionsfläche                    | sehr gering             | hoch, wenig externe Abhängigkeit        |
  | Datenzugriff            | ORM (z. B. Drizzle oder Prisma)                 | hoch, weniger Boilerplate                    | hoch (generierte/typisierte Query-APIs)                          | gut bis sehr gut, je nach ORM   | eingebaute Migrationswerkzeuge            | hoch                                        | mittel, zusätzliche Abhängigkeit als Angriffsfläche | mittel                  | abhängig von Projektpflege des ORM      |
  | Unit-/Integrationstests | Vitest                                          | hoch                                         | hoch (native TS-Unterstützung)                                   | n/a                             | n/a                                       | hoch                                        | gering                                              | gering bis mittel       | sehr wahrscheinlich, aktiv gepflegt     |
  | E2E-Tests               | Playwright                                      | hoch                                         | hoch (TS-API)                                                    | n/a                             | n/a                                       | hoch                                        | gering                                              | mittel                  | sehr wahrscheinlich, aktiv gepflegt     |

- **Offener Punkt innerhalb der Auswahl:** direkte SQLite-Schicht vs. ORM war die einzige Stelle mit echtem Zielkonflikt (Kontrolle/Einfachheit vs. eingebaute Migrationswerkzeuge/Typensicherheit) — siehe finale Entscheidung unten.

### Finale Entscheidung

HealthChron verwendet:

- TypeScript
- React für das Frontend
- Node.js für das Backend
- SQLite als produktive Datenbank
- `better-sqlite3` als SQLite-Treiber
- Drizzle ORM als typisierte Datenbankschicht
- Drizzle Kit für versionierte SQL-Migrationen
- Vitest für Unit- und Integrationstests
- Playwright für E2E-Tests

Prisma wird nicht verwendet. Eine ausschließlich direkte, im gesamten Projekt verteilte `better-sqlite3`-Zugriffsschicht wird ebenfalls nicht verwendet.

### Begründung

Drizzle ORM wird ausgewählt, weil:

- es eine typisierte TypeScript-Datenbankschicht bereitstellt,
- es nah an SQL bleibt,
- es SQLite und `better-sqlite3` direkt unterstützt,
- Schemaänderungen über nachvollziehbare SQL-Migrationen verwaltet werden können,
- die Datenbankstruktur weiterhin technisch prüfbar bleibt,
- weniger eigene Mapper- und CRUD-Infrastruktur entwickelt werden muss,
- es für eine lokale, selbst gehostete Einzelnutzeranwendung ausreichend schlank ist,
- eine spätere Migration auf ein anderes relationales Datenbanksystem grundsätzlich nicht unnötig erschwert wird.

`better-sqlite3` wird als Treiber verwendet, weil:

- es eine einfache und kontrollierbare SQLite-Anbindung für Node.js bietet,
- es Transaktionen unterstützt,
- synchrone Zugriffe für den geplanten Einzelnutzerbetrieb akzeptabel sind,
- es keine eigene Netzwerk- oder Cloud-Abhängigkeit einführt.

Prisma wird nicht ausgewählt, weil:

- es für dieses SQLite-zentrierte Einzelbenutzerprojekt eine größere Abstraktions- und Werkzeugschicht einführen würde,
- HealthChron möglichst nah an nachvollziehbarem SQL bleiben soll,
- Drizzle für die vorgesehenen Anforderungen ausreichend ist.

Eine ausschließlich direkte SQLite-Schicht wird nicht ausgewählt, weil sonst Typisierung, Migrationen, Beziehungen, Mapper und wiederkehrende Abfragen weitgehend selbst entwickelt und dauerhaft gepflegt werden müssten.

### Verbindliche Datenbankregeln

**Zentrale Zugriffsschicht**

- Alle produktiven Datenbankzugriffe erfolgen über eine zentrale serverseitige Datenbankschicht.
- React beziehungsweise der Browser darf niemals direkt auf die SQLite-Datei zugreifen.
- Direkte SQL-Abfragen außerhalb der zentralen Datenbankschicht sind nicht zulässig.
- Ausnahmen gelten ausschließlich für versionierte Migrationen und klar begründete, zentral gekapselte Spezialabfragen.

**Datenbankdatei**

- Es gibt genau eine produktive SQLite-Datenbankdatei.
- Eine technisch getrennte Testdatenbank ist zulässig.
- Datenbankdateien dürfen nicht committed werden.
- Der Pfad der Datenbank wird serverseitig konfiguriert.
- Im Frontend darf kein Dateipfad der Datenbank bekannt sein.

**Migrationen**

- Jede Schemaänderung benötigt eine versionierte Migration.
- Bereits angewendete Migrationen dürfen nicht nachträglich verändert werden.
- Korrekturen erfolgen über eine neue Migration.
- Migrationen werden vor der Anwendung auf einer Kopie beziehungsweise Testdatenbank geprüft.
- Migrationen dürfen keine Gesundheitsdaten stillschweigend verwerfen.
- Potenziell destruktive Migrationen benötigen eine dokumentierte Sicherungs- und Rückfallstrategie.
- Die Datenbankversion muss technisch nachvollziehbar sein.

**Transaktionen**

Transaktionen sind mindestens erforderlich bei:

- Arztbesuch mit Fahrt- und Kosteninformationen
- Änderung einer Medikamentendosierung mit Historieneintrag
- Importen
- Restore-Vorgängen
- Löschungen mit abhängigen Datensätzen
- Änderungen mehrerer fachlich zusammengehöriger Tabellen

Eine fachlich zusammengehörige Änderung muss vollständig erfolgreich sein oder vollständig zurückgerollt werden.

**SQLite-Pragmas**

Die endgültigen Laufzeit-Pragmas werden erst in HC-01 technisch festgelegt und getestet. Dabei sind mindestens zu prüfen: `foreign_keys`, `busy_timeout`, `journal_mode`, `synchronous`.

Regeln:

- Fremdschlüsselprüfung muss aktiviert sein (`foreign_keys = ON`).
- WAL darf nicht allein aus Leistungsgründen aktiviert werden.
- Bei aktiviertem WAL muss die Haltbarkeitseinstellung ausdrücklich geprüft werden.
- Für Gesundheitsdaten hat Datenhaltbarkeit Vorrang vor maximaler Schreibgeschwindigkeit.
- Die gewählten Pragmas müssen automatisiert getestet und dokumentiert werden.

**Zeit- und Zahlenwerte**

- Zeitstempel werden eindeutig und konsistent gespeichert.
- Kalenderdaten ohne Uhrzeit werden von Zeitpunkten mit Uhrzeit getrennt behandelt.
- Entfernungen werden nicht als unstrukturierter Text gespeichert.
- Geldbeträge dürfen nicht als unkontrollierte Gleitkommazahlen gespeichert werden.
- Die konkrete Speicherung von Geld, Entfernung und Dosierung wird in HC-01 im Datenmodell festgelegt.

- **Neubewertung:** Die SQLite-Pragmas werden in HC-01 technisch festgelegt und getestet; das Datenmodell für Geld-/Entfernungs-/Dosierungswerte wird ebenfalls in HC-01 festgelegt. Die Grundsatzentscheidung Drizzle + better-sqlite3 selbst wird nur bei grundlegend geänderten Anforderungen (z. B. Mehrbenutzerbetrieb, siehe ADR-001) neu bewertet.
- **Status:** Angenommen

---

## Weiterhin offene Entscheidungen (nicht Teil dieses Auftrags)

## ADR-007 — Authentifizierungsstrategie

- **Datum:** 2026-07-23
- **Ausgangslage:** Mindestanforderungen aus `SICHERHEIT.md` (Benutzeranmeldung, sichere Passwortspeicherung, Session-Timeout, Schutz vor Brute Force, CSRF-Schutz bei Cookie-Sessions, sichere Cookies, Logout auf allen Geräten) standen fest, die konkrete Umsetzungsstrategie nicht. HealthChron ist zunächst eine Einzelnutzeranwendung (ADR-002), es gibt keine öffentliche Registrierung und keinen Mehrmandantenbetrieb. Vor HC-03.2 (Benutzer- und Sitzungsschema) muss die Grundsatzstrategie feststehen, damit das Datenbankschema nicht auf Basis unentschiedener Grundsatzfragen entworfen wird.
- **Betrachtete Optionen:**

  | Bereich                                    | Kandidat A                                                         | Kandidat B                                     | Kandidat C |
  | ------------------------------------------ | ------------------------------------------------------------------ | ---------------------------------------------- | ---------- |
  | Session-Strategie                          | serverseitige Sessions (Session-ID im Cookie, Sitzungsdaten in DB) | JWT im Cookie oder Browser-Storage (stateless) | —          |
  | Passwort-Hashing                           | Argon2id                                                           | bcrypt                                         | scrypt     |
  | CSRF-Schutz                                | sitzungsgebundenes Synchronizer-Token (serverseitig gespeichert)   | Double-Submit-Cookie                           | —          |
  | Ersteinrichtung/Passwort-Wiederherstellung | CLI-basiert (lokaler administrativer Zugriff)                      | öffentliche Registrierung mit E-Mail-Reset     | —          |

- **Entscheidung:**
  - Serverseitige Sessions. Kein JWT im Browser-Storage oder in einem für JavaScript lesbaren Cookie.
  - Argon2id für Passwort-Hashes (Bibliothek und konkrete Parameter erst in HC-03.3, nicht Teil dieser Entscheidung als Code).
  - Sitzungsgebundenes CSRF-Token (Synchronizer-Pattern): serverseitig als Hash gespeichert, an die jeweilige Session gebunden.
  - CLI-basierte Ersteinrichtung des ersten Kontos und CLI-basierte Passwort-Wiederherstellung. Keine öffentliche Registrierung, keine E-Mail-basierte Passwort-Wiederherstellung.
  - Sichere Cookies: `HttpOnly`, `Secure` in Produktion, `SameSite=Strict` als Ausgangspunkt (keine erkennbare Cross-Site-Notwendigkeit; endgültige Festlegung mit der konkreten Implementierung in HC-03.4).
  - Sitzungsablauf über sowohl Idle- als auch Absolut-Timeout (konkrete Spalten in HC-03.2, konkrete Dauerwerte in HC-03.4).
  - Schutz vor Brute Force über eine dedizierte `login_attempts`-Datengrundlage (HC-03.2), Rate-Limiting-Logik darauf aufbauend in HC-03.5.
  - Eine optionale, ungenutzte `external_identity_id` an `users` bereitet eine spätere zentrale ChronSuite-Identität vor, ohne aktuelle Abhängigkeit zu ChronCore (kein Fremdschlüssel, keine Netzwerkverbindung, keine automatische Befüllung, kein Login über dieses Feld).
- **Begründung:**
  - Serverseitige Sessions erlauben serverseitigen, sofortigen Widerruf einzelner oder aller Sitzungen eines Benutzers — von `SICHERHEIT.md` ausdrücklich als „Logout auf allen Geräten" gefordert. Ein stateless JWT bräuchte dafür ohnehin eine serverseitige Sperrliste, was den Hauptvorteil von JWT (kein serverseitiger Zustand) wieder aufhebt, bei gleichzeitig höherer Komplexität.
  - Argon2id ist der aktuell von OWASP empfohlene Algorithmus für Passwort-Hashing, widerstandsfähiger gegen GPU-/ASIC-gestützte Angriffe als bcrypt und in aktiven, gepflegten Node.js-Bibliotheken verfügbar.
  - Ein sitzungsgebundenes CSRF-Token passt zum bereits gewählten Session-Modell und lässt sich zusammen mit der Session widerrufen; ein Double-Submit-Cookie wäre ein zusätzlicher, von der Session unabhängiger Mechanismus ohne erkennbaren Vorteil für diesen Anwendungsfall.
  - CLI-basierte Ersteinrichtung passt zur Einzelnutzer-Ausrichtung: kein öffentlicher Registrierungs-Endpunkt nötig, kleinere Angriffsfläche, keine Mailversand-Infrastruktur ausschließlich für einen Passwort-Reset. Physischer beziehungsweise administrativer Zugriff auf das selbst gehostete System wird als gegeben vorausgesetzt (Local-First-Grundprinzip, `SICHERHEIT.md`).
- **Folgen:**
  - Kein JWT-Handling, keine JWT-Bibliothek im Projekt notwendig.
  - Das Datenbankschema (HC-03.2) muss Sessions inklusive Ablaufzeitpunkten und CSRF-Token-Hash sowie Login-Versuche abbilden.
  - Argon2id-Bibliothek wird erst in HC-03.3 als Abhängigkeit eingeführt, nicht in HC-03.1 oder HC-03.2.
  - CLI-Tooling für Ersteinrichtung und Passwort-Wiederherstellung ist ein eigener Umsetzungsschritt (HC-03.3).
  - Es entsteht keine öffentliche Registrierungsseite oder -API in der gesamten Anwendung.
  - Eine spätere Mehrbenutzererweiterung über ChronSuite (zentrale Identität) bleibt möglich, ohne das lokale Primärschlüsselmodell (`users.id`) zu brechen (siehe `external_identity_id`).
- **Neubewertung:** bei einer Mehrbenutzererweiterung über ChronSuite (zentrale Identität), oder falls sich die Einzelnutzer-Prämisse (ADR-002) grundlegend ändert.
- **Status:** Angenommen — mit dem Auftrag zu HC-03.3 (Setup- und Passwortverwaltung) bestätigt: Argon2id-Bibliothek (`argon2`, npm) und konkrete Kostenparameter (m=19456 KiB, t=2, p=1, orientiert an der OWASP-Mindestempfehlung) in `backend/src/modules/auth/domain/passwordHash.ts` festgelegt und dokumentiert. CLI-Ersteinrichtung (`auth:setup`) und CLI-Passwort-Wiederherstellung (`auth:reset-password`) implementiert. Login, Sitzungsprüfung, CSRF und Rate Limiting folgen weiterhin erst in HC-03.4/.5. Mit dem Auftrag zu HC-03.4 (Login, Logout und Sitzungsprüfung) zusätzlich bestätigt: Session-Token- und CSRF-Token-Erzeugung (`crypto.randomBytes(32)` base64url, SHA-256-Hash zur Speicherung, `backend/src/modules/auth/domain/sessionToken.ts`/`csrfToken.ts`) genau wie hier vorgesehen implementiert; Session-Cookie mit `HttpOnly`, `Secure` in Produktion, `SameSite=Strict` (`backend/src/modules/auth/domain/cookies.ts`); Sitzungsdauern konfigurierbar über `HEALTHCHRON_SESSION_IDLE_MINUTES` (Default 30 Minuten) und `HEALTHCHRON_SESSION_ABSOLUTE_HOURS` (Default 12 Stunden). Mit dem Auftrag zu HC-03.5 (CSRF, Rate Limiting und Sicherheitsheader) schließlich vollständig umgesetzt: CSRF-Prüfung header-basiert (`X-CSRF-Token`, zeitkonstanter Vergleich, `backend/src/modules/auth/domain/csrfVerification.ts`) sowie Login-CSRF-Schutz über Origin-/Referer-Abgleich; Rate Limiting mit Konto- (5 Fehlversuche/15 Min.) und Quell-Fingerprint (20 Versuche/15 Min., `backend/src/modules/auth/domain/rateLimit.ts`), konfigurierbar über `HEALTHCHRON_RATE_LIMIT_*`; Sicherheitsheader über eine eigene `securityHeadersMiddleware.ts` (keine neue Abhängigkeit); `trust proxy` strikt konfigurierbar über `HEALTHCHRON_TRUST_PROXY` (niemals pauschal `true`). ADR-007 ist damit vollständig implementiert, HC-03 (Authentifizierung und Sicherheit) vollständig abgeschlossen.

## ADR-008 — Backup-Verschlüsselung

- **Ausgangslage:** Backups müssen dauerhaft wiederherstellbar sein, dürfen aber keine unverschlüsselten Gesundheitsdaten außerhalb der eigenen Infrastruktur enthalten.
- **Entscheidung:** offen.
- **Neubewertung:** vor HC-11 (Backup und Restore, siehe docs/ROADMAP.md).
- **Status:** offen

## ADR-009 — PWA-Unterstützung

- **Ausgangslage:** `docs/PROJEKT.md` empfiehlt PWA-Fähigkeit erst nach stabiler Webversion.
- **Entscheidung:** offen, tendenziell „erst nach stabiler Webversion" gemäß Empfehlung.
- **Neubewertung:** nach HC-05 (Arztbesuche und Kalender, siehe docs/ROADMAP.md), wenn Kernfunktionen stehen.
- **Status:** offen

## ADR-010 — UUIDv7 als Primärschlüsselstrategie für fachliche Stammdaten

- **Datum:** 2026-07-22
- **Ausgangslage:** HC-01 verwendet UUIDv7 (TEXT) bereits für die technischen Tabellen `settings` und `audit_log` (`backend/src/services/id.ts`), ausdrücklich nur „für technische Tabellen", die Bestätigung für fachliche Daten war laut `docs/fortschritt/HC-01.md` für HC-02 vorgesehen. Mit der HC-02-Spezifikation (`docs/specs/Stammdaten.md`) entsteht erstmals ein konkreter Bedarf für fachliche Primärschlüssel (`doctors`, `medical_facilities`, `specialties`, `addresses`, `doctor_specialties`, `doctor_facility_assignments`).
- **Optionen:** UUIDv7 als TEXT (wie bei den technischen Tabellen fortführen) / fortlaufende Integer-IDs (`INTEGER PRIMARY KEY AUTOINCREMENT`) / UUIDv4.
- **Entscheidung:** UUIDv7 als TEXT wird einheitlich für alle fachlichen Primärschlüssel verwendet, dieselbe Strategie wie bei den technischen HC-01-Tabellen.
- **Begründung:**
  - Konsistenz mit der bereits getroffenen und getesteten HC-01-Entscheidung, keine zweite ID-Strategie im selben Projekt.
  - UUIDv7 ist zeitlich sortierbar, anders als UUIDv4, was Indizierung und `created_at`-nahe Sortierung begünstigt.
  - IDs werden anwendungsseitig erzeugt (nicht erst beim `INSERT` durch die Datenbank), was für spätere Zusammenführungen (siehe „Dubletten und Zusammenführung" in `docs/specs/Stammdaten.md`) und einen möglichen Export/Import einfacher nachvollziehbar ist als datenbankinterne Autoincrement-Werte.
  - Betrifft mehrere künftige Module (Arztbesuche, Medikamente, Kosten und weitere referenzieren Stammdaten-IDs), hat langfristige Auswirkungen und wäre nach breiter Nutzung nur mit aufwendiger Migration umkehrbar — erfüllt damit die Kriterien für eine projektweite Entscheidung statt einer lokalen Spezifikationsdetails.
- **Folgen:** Alle fachlichen Fremdschlüssel referenzieren TEXT-IDs, nicht INTEGER. Kein Autoincrement-Verhalten, IDs müssen vor dem Schreiben serverseitig erzeugt werden (wie bereits in HC-01 üblich).
- **Neubewertung:** Nicht vorgesehen, außer bei grundlegend geänderten Anforderungen an die Datenbank selbst (siehe ADR-001).
- **Status:** Angenommen — mit dem Auftrag zu HC-02.2 (Datenbankschema und erste Migration) bestätigt und in `backend/src/database/schema/` sowie der Migration `0001_amused_wild_pack.sql` umgesetzt: `doctors`, `medical_facilities`, `specialties`, `addresses`, `doctor_specialties`, `doctor_facility_assignments` verwenden durchgängig UUIDv7-TEXT-Primärschlüssel.
