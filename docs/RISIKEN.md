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

## Ergänzte Risiken nach HC-02-Spezifikation (Medizinische Stammdaten)

Diese vier Risiken betreffen die spätere Implementierung (ab HC-02.2). Grundlage: `docs/specs/Stammdaten.md`.

### 15. Verfälschung historischer Daten durch Stammdatenänderung

**Risiko:** Eine Praxis zieht um oder ändert die Adresse. Frühere Arztbesuche dürfen nicht nachträglich so erscheinen, als hätten sie am neuen Standort stattgefunden.

**Maßnahmen (für spätere Umsetzung, insbesondere HC-05):**

- historischer Snapshot am Arztbesuch
- versionierte Adresszuordnung
- gültigkeitsbasierte Beziehungen (analog zu `doctor_facility_assignments.valid_from`/`valid_until`)

**Status:** offen. In HC-02 selbst nicht wirksam, da noch keine Arztbesuche existieren; muss vor HC-05 entschieden sein.

### 16. Dubletten und fehlerhafte Zusammenführung

**Risiko:** Doppelte Ärzte oder Einrichtungen führen zu getrennten Dokumenthistorien, falschen Zuordnungen oder Datenverlust bei einer fehlerhaften Zusammenführung.

**Maßnahmen:**

- nur Hinweise, keine automatische Zusammenführung
- Nutzerbestätigung erforderlich
- transaktionale Zusammenführung (siehe ADR-006, Transaktionsregeln)
- Audit und Vorprüfung vor jeder Zusammenführung

**Status:** offen. Seit HC-02.2 wie vorgesehen umgesetzt: `doctors`/`medical_facilities` haben bewusst keine Unique-Constraint auf Namen (Dubletten sind auf Schemaebene möglich, siehe `backend/src/database/schema/doctors.ts`/`medicalFacilities.ts`), Hinweis-/Merge-Funktion selbst ist weiterhin nicht Teil von HC-02.

### 17. Unstrukturierte Freitextfelder

**Risiko:** Freitext (`notes` an `doctors`/`medical_facilities`) kann versehentlich Diagnosen, sensible Notizen oder unprüfbare Daten enthalten, obwohl diese Tabellen bewusst keine Gesundheitsdaten führen sollen.

**Maßnahmen:**

- Freitext auf kurze organisatorische Hinweise begrenzen (fachlich, nicht technisch durchsetzbar)
- klare Feldzwecke in der Spezifikation dokumentiert
- keine Freitexte in Standardlogs
- später begrenzte Feldlängen bei der Migration

**Status:** teilweise adressiert seit HC-02.4. Der HC-02.2-Auftrag nannte keinen konkreten Grenzwert und die Datenbank-`CHECK`-Constraint enthält bewusst weiterhin keine Längenbegrenzung (keine Migration geändert). Der HC-02.4-Auftrag verlangt jedoch ausdrücklich „maximale sinnvolle Feldlängen" an der Repository-Grenze; `notes` ist dort auf 4000 Zeichen begrenzt (`FIELD_MAX_LENGTH.notes`, `backend/src/modules/masterData/domain/validation.ts`) — großzügig genug für organisatorische Hinweise, verhindert aber das Ablegen kompletter Dokumente über die zentrale Zugriffsschicht. Inhaltlich weiterhin nicht durchsetzbar (Freitext lässt beliebigen Inhalt innerhalb des Limits zu), akzeptiertes Restrisiko.

### 19. Zu frühe generische Repository-Abstraktion

**Risiko:** Eine gemeinsame `BaseRepository<T>`-Basisklasse für alle Stammdaten-Repositories würde die fachlichen Unterschiede zwischen den Tabellen verdecken: Ärzte und Einrichtungen werden archiviert, Fachrichtungen nur deaktiviert, Adressen unterliegen eigenen Lösch-/Nutzungsregeln, Zuordnungen haben zeitliche Gültigkeit, Such-/Sortierregeln unterscheiden sich fachlich pro Tabelle.

**Maßnahmen:**

- fachlich eigenständige Repository-Klassen je Tabelle (`AddressRepository`, `SpecialtyRepository`, `DoctorRepository`, `FacilityRepository`, `DoctorSpecialtyRepository`, `DoctorFacilityRepository`)
- nur kleine gemeinsame technische Helfer (Pagination, Sortierrichtung, Fehlerabbildung, Zeile-zu-Domain-Mapper) statt einer generischen CRUD-Basisklasse
- keine dynamische Tabellenlogik

**Status:** umgesetzt seit HC-02.4 (siehe `backend/src/modules/masterData/`). Kein aktives Risiko mehr, solange künftige Repositories (z. B. für Arztbesuche, HC-05) diesem Muster folgen statt eine gemeinsame Basisklasse einzuführen.

### 20. Unicode- und Suchnormalisierung

**Risiko:** SQLites Standardkollation (`BINARY`) behandelt internationale Schreibweisen und deutsche Umlaute bei Vergleichen und `LIKE`-Suchen nur eingeschränkt (z. B. keine Groß-/Kleinschreibungs-Äquivalenz für „Ä"/„ä" ohne weitere Konfiguration).

**Maßnahmen:**

- `normalizeSpecialtyName` (HC-02.4) nutzt `toLocaleLowerCase("de-DE")` statt der einfachen ASCII-`toLowerCase()`, damit deutsche Umlaute beim Vergleich korrekt behandelt werden — automatisiert getestet (`backend/tests/unit/masterData/specialty.test.ts`).
- Freitextsuche (`searchText` in `DoctorFilter`/`FacilityFilter`/`SpecialtyFilter`) verwendet SQLite-`LIKE`, das für Ansichts-/Filterzwecke case-sensitiv auf Nicht-ASCII-Zeichen bleibt (SQLites `LIKE` ist nur für ASCII case-insensitive) — keine scheinbar intelligente Fuzzy- oder Dublettenerkennung eingeführt.

**Status:** offen, akzeptiertes Restrisiko für die Freitextsuche selbst (nur `normalizeSpecialtyName` ist von der Einschränkung ausgenommen). Eine vollständig Unicode-korrekte `LIKE`-Suche würde eine SQLite-Collation-Erweiterung oder eine andere Suchtechnologie erfordern — außerhalb des Umfangs von HC-02.4 (siehe Auftrag Abschnitt 18, „keine neue Volltextsuchmaschine").

### 21. Race Condition bei primärer Zuordnung

**Risiko:** Zwei parallele Schreibvorgänge könnten mehrere primäre Fachrichtungs- oder Einrichtungszuordnungen für denselben Arzt erzeugen, wenn nur Anwendungslogik ohne Datenbank-Absicherung greift.

**Maßnahmen:**

- `DoctorSpecialtyRepository.assign`/`setPrimary` und `DoctorFacilityRepository.assign`/`setPrimary` demoten die bisherige primäre Zuordnung und setzen die neue innerhalb derselben `withTransaction`-Transaktion (kein Zwischenzustand mit zwei Primärzuordnungen sichtbar).
- Die Datenbank sichert zusätzlich über die bereits bestehenden partiellen Unique-Indizes ab (`doctor_specialties_one_primary_idx`, `doctor_facility_assignments_one_active_primary_idx`, beide HC-02.2) — die Transaktion allein wäre bei einer Mehrbenutzer-Erweiterung nicht ausreichend, siehe Risiko 11 („Gleichzeitige SQLite-Schreibzugriffe").
- Automatisiert getestet: wiederholte `setPrimary`-Aufrufe erzeugen nie mehr als eine primäre Zeile je Arzt.

**Status:** adressiert seit HC-02.4 für den aktuellen Einzelnutzerbetrieb (SQLite erlaubt ohnehin nur einen gleichzeitigen Schreibvorgang, siehe Risiko 11). Bei einer späteren Mehrbenutzererweiterung (siehe ADR-001, „Neubewertung") sollte der partielle Unique-Index erneut explizit als alleinige, transaktionsunabhängige Absicherung geprüft werden.

### 22. Archivierte Stammdaten und neue Beziehungen

**Risiko:** Ein archivierter Arzt oder eine archivierte Einrichtung könnte versehentlich einer neuen Zuordnung zugewiesen werden, obwohl beide als „nicht mehr aktiv im laufenden Betrieb" gelten.

**Maßnahmen:**

- `DoctorFacilityRepository.assign` prüft `archivedAt` von Arzt und Einrichtung vor dem Anlegen einer neuen Zuordnung und lehnt mit `InvalidStateError` ab.
- `DoctorSpecialtyRepository.assign` lehnt die Zuordnung zu einer deaktivierten Fachrichtung ab.
- Bestehende (historische) Zuordnungen bleiben in jedem Fall lesbar, unabhängig vom Archivierungsstatus der referenzierten Ärzte/Einrichtungen.
- Automatisiert getestet (`backend/tests/integration/masterData/doctorFacilityRepository.test.ts`, `doctorSpecialtyRepository.test.ts`).

**Status:** adressiert seit HC-02.4.

## Ergänzte Risiken nach ADR-007 (Authentifizierungsstrategie)

### 23. CLI-basierte Ersteinrichtung und Passwort-Wiederherstellung ohne E-Mail-Fallback

**Risiko:** Verliert die einzige Nutzerin oder der einzige Nutzer den administrativen Zugriff (CLI/Serverzugriff) und das Passwort gleichzeitig, gibt es keinen E-Mail-basierten Wiederherstellungsweg (bewusste Entscheidung, ADR-007). Eine Wiederherstellung ist dann nur über direkten Datenbankzugriff möglich.

**Bewertung:** Für den Einzelnutzerbetrieb mit ohnehin vorausgesetztem administrativem Zugriff auf die eigene Infrastruktur (Local-First-Grundprinzip) gering.

**Maßnahmen:**

- CLI-Wiederherstellungswerkzeug (HC-03.3) muss ohne laufenden Login-Zustand funktionieren (direkter, lokal ausgeführter Prozess).
- Dokumentierter Rückfall über Datenbank-Backup/-Snapshot (siehe HC-11).
- Keine automatische Kontosperre, die administrativen CLI-Zugriff selbst blockiert.

**Status:** akzeptiertes Restrisiko passend zur Einzelnutzer- und Local-First-Ausrichtung, wird bei einer ChronSuite-Mehrbenutzererweiterung neu bewertet. Das CLI-Wiederherstellungswerkzeug selbst ist seit HC-03.3 umgesetzt (`npm run auth:reset-password`, `backend/src/modules/auth/cli/resetPasswordCli.ts`) und funktioniert ohne laufenden Login-Zustand, wie hier gefordert.

### 18. Unklare Arzt-Einrichtungs-Historie

**Risiko:** Wechsel der Einrichtung und parallele Tätigkeiten an mehreren Einrichtungen werden falsch dargestellt, wenn Zuordnungszeiträume sich unbemerkt überschneiden oder mehrfach als primär markiert sind.

**Maßnahmen:**

- gültigkeitsbasierte Zuordnungen (`valid_from`/`valid_until`)
- mehrere parallele Einträge ausdrücklich zulässig
- Primärkennzeichnung (`is_primary`) mit Eindeutigkeitsregel
- Überschneidungsvalidierung (Anwendungslogik, siehe „Offene Fragen" in `docs/specs/Stammdaten.md`)

**Status:** teilweise adressiert seit HC-02.2, Primärkennzeichnung seit HC-02.4 zusätzlich auf Anwendungsebene abgesichert. Primärkennzeichnung ist als Datenbank-Constraint umgesetzt (partieller Unique-Index `doctor_facility_assignments_one_active_primary_idx`, höchstens eine aktive primäre Zuordnung je Arzt) und automatisiert getestet; `DoctorFacilityRepository.setPrimary`/`assign` setzen die Primärkennzeichnung zusätzlich transaktional um (siehe Risiko 21). Die Überschneidungsvalidierung zeitlich überlappender, nicht-primärer Zuordnungen bleibt bewusst offen: Der HC-02.4-Auftrag stellt ausdrücklich klar, dass „Überschneidungen nicht pauschal verhindert werden dürfen, da parallele Tätigkeiten zulässig sind" — das ist keine technische Lücke, sondern eine fachliche Entscheidung, weiterhin Anwendungslogik für HC-04, falls künftig überhaupt benötigt.

## Ergänzte Risiken nach HC-03.2 (Benutzer- und Sitzungsschema)

### 24. Session-Token-Hash-Kollision oder falsche Normalisierung

**Risiko:** Zwei Sitzungen erhalten denselben `session_token_hash`, oder ein zu kurzer Hash erlaubt Brute-Force-Erraten gültiger Sitzungen.

**Maßnahmen:**

- `session_token_hash` ist `UNIQUE` (Datenbank-Constraint, automatisiert getestet).
- Der zugrunde liegende Session-Token wird erst in HC-03.4 erzeugt; er muss kryptographisch sicher zufällig und ausreichend lang sein.
- Der vollständige Hash wird gespeichert, keine Kürzung ohne dokumentierte Sicherheitsanalyse.

**Status:** auf Schemaebene adressiert (UNIQUE-Constraint seit HC-03.2). Die konkrete Token-Erzeugung ist seit HC-03.4 umgesetzt (`crypto.randomBytes(32)`, base64url, volle 256-Bit-Entropie, SHA-256-Hash zur Speicherung, siehe `backend/src/modules/auth/domain/sessionToken.ts`) — kein Kollisions- oder Erratbarkeitsvorfall in den automatisierten Tests beobachtet, `session_token_hash` bleibt zusätzlich `UNIQUE` als zweite Verteidigungslinie.

### 25. Unbegrenztes Wachstum von `login_attempts`

**Risiko:** Ohne Bereinigung wächst `login_attempts` unbegrenzt, was Speicherplatz verbraucht und Abfragen verlangsamt.

**Maßnahmen:**

- Zeitindizes (`login_attempts_attempted_at_idx`, kombinierter Index auf Fingerprint+Zeitpunkt) seit HC-03.2 vorhanden, damit eine spätere Bereinigung effizient nach Zeitraum filtern kann.
- Konkrete Aufbewahrungsdauer und Bereinigungsjob folgen erst in HC-03.5.

**Status:** seit HC-03.5 adressiert — `npm run auth:cleanup` (`backend/src/modules/auth/cli/cleanupCli.ts`) löscht `login_attempts` älter als `HEALTHCHRON_CLEANUP_RETENTION_DAYS` (Default 30 Tage). Kein eingebauter Scheduler, der Betreiber muss den periodischen Aufruf selbst einrichten (siehe Risiko 36) — das Werkzeug selbst ist vollständig implementiert und automatisiert getestet.

### 26. Externe Identitätszuordnung (`external_identity_id`)

**Risiko:** Bei einer späteren ChronSuite-Anbindung könnte ein Benutzer fälschlich oder doppelt einer externen Identität zugeordnet werden.

**Maßnahmen:**

- `external_identity_id` ist optional und `UNIQUE`, sofern gesetzt (SQLite erlaubt mehrere `NULL`-Werte in einem Unique-Index, automatisiert getestet).
- Keine aktuelle Verwendung, keine automatische Befüllung, kein Login über dieses Feld.
- Ein kontrollierter Migrations-/Verknüpfungsprozess wird erst bei tatsächlichem ChronSuite-Bedarf entworfen.

**Status:** offen, akzeptiertes Restrisiko für eine noch nicht existierende künftige Integration.

### 27. Veraltete (abgelaufene/widerrufene) Sitzungen

**Risiko:** Abgelaufene oder widerrufene Sitzungen sammeln sich dauerhaft in `sessions` an, da sie zur Auditierbarkeit bewusst nicht gelöscht werden.

**Maßnahmen:**

- Indizes auf `idle_expires_at`, `absolute_expires_at` und `revoked_at` seit HC-03.2 vorhanden, damit eine spätere Bereinigung effizient filtern kann.
- Physische Löschung erst nach einer noch zu definierenden Aufbewahrungsregel (HC-03.5), nicht in HC-03.2.

**Status:** seit HC-03.5 adressiert — dieselbe Bereinigungs-CLI wie bei Risiko 25 löscht zusätzlich widerrufene/abgelaufene `sessions`, die seit mindestens der Aufbewahrungsfrist widerrufen bzw. abgelaufen sind (`SessionRepository.deleteRevokedOrExpiredBefore`). Wie bei Risiko 25 bleibt die Einrichtung des periodischen Aufrufs Betreiberaufgabe (Risiko 36).

## Ergänzte Risiken nach HC-03.3 (Setup- und Passwortverwaltung)

### 28. Argon2id-Kostenparameter zu schwach oder zu teuer für die Zielhardware

**Risiko:** Die gewählten Argon2id-Parameter (`backend/src/modules/auth/domain/passwordHash.ts`) könnten sich als zu schwach (leichter anzugreifen) oder auf bescheidener Selbsthosting-Hardware als zu teuer (spürbare Verzögerung bei Setup/Login) erweisen.

**Maßnahmen:**

- Parameter orientieren sich an der dokumentierten OWASP-Mindestempfehlung für Argon2id (m=19456 KiB, t=2, p=1), keine frei erfundenen Werte.
- Zentral an einer Stelle definiert (`ARGON2_OPTIONS`), nicht über mehrere Aufrufstellen verteilt.
- `passwordNeedsRehash()` ist bereits vorbereitet, um bestehende Hashes bei einer künftigen Parameteranhebung zu erkennen (tatsächliche Rehash-Durchführung beim Login folgt erst HC-03.4).

**Status:** akzeptiertes Restrisiko für den aktuellen Stand. Neubewertung bei konkreten Performance-Beobachtungen auf der Zielhardware oder neuen OWASP-Empfehlungen.

### 29. Race Condition bei paralleler CLI-Ersteinrichtung

**Risiko:** Zwei gleichzeitig gestartete `auth:setup`-Aufrufe könnten die Einzelnutzerregel umgehen und zwei initiale Benutzer anlegen.

**Maßnahmen:**

- Zustandsprüfung („existiert bereits ein Benutzer?") und Insert laufen in derselben Datenbanktransaktion (`UserRepository.createInitialUser`), nicht als zwei getrennte Schritte.
- `username_normalized` bleibt zusätzlich `UNIQUE` (seit HC-03.2) als zweite Verteidigungslinie bei gleichem Anmeldenamen.

**Status:** adressiert für den realistischen Bedrohungsfall (lokal ausgeführtes Admin-CLI, kein paralleler Mehrbenutzerbetrieb). Nicht durch einen dedizierten Nebenläufigkeitstest verifiziert, da die einzige öffentliche Schreibpfad-API (`createInitialUser`) den zweiten Aufruf bereits vor jedem Schreibzugriff blockiert.

### 30. Keine garantierte Speicherbereinigung von Klartextpasswörtern

**Risiko:** JavaScript/Node.js bietet kein zuverlässiges, garantiertes Überschreiben von String-Inhalten im Speicher; ein Klartextpasswort kann theoretisch länger im Prozessspeicher verbleiben, als die Variable sichtbar referenziert wird (siehe Auftrag Abschnitt 6).

**Maßnahmen:**

- Passwörter werden nicht in globalen Variablen gehalten, nicht serialisiert, nicht in strukturierten Logs übergeben und nicht länger als nötig weitergereicht (Validierung → Hash-Erzeugung → Verwerfen der lokalen Referenz).
- Dieses Restrisiko wird hier bewusst dokumentiert statt stillschweigend als „gelöst" behandelt — es gibt keine falsche Zusicherung einer garantierten Speicherbereinigung.

**Status:** akzeptiertes, technisch bedingtes Restrisiko der gewählten Laufzeitumgebung (Node.js/ADR-006), nicht spezifisch für HC-03.3.

## Ergänzte Risiken nach HC-03.4 (Login, Logout und Sitzungsprüfung)

### 31. Login-Versuchs-Fingerprints ohne Rate-Limiting-Policy

**Risiko:** `loginService` protokolliert jeden Login-Versuch über SHA-256-Fingerprints des normalisierten Anmeldenamens und von `req.ip` (`backend/src/modules/auth/loginService.ts`). Diese Fingerprint-Erzeugung ist bewusst simpel gehalten und dient ausschließlich dazu, die `NOT NULL`-Spalten von `login_attempts` (HC-03.2) zu befüllen — ohne begleitende Schwellwerte oder Sperrlogik schützt sie für sich genommen noch nicht vor Brute-Force-Angriffen.

**Maßnahmen:**

- Jeder Login-Versuch wird unabhängig vom Ergebnis protokolliert (kein stiller Datenverlust für eine spätere Auswertung).
- Fingerprints statt Klartext-Anmeldename/-IP-Adresse, konsistent mit der bereits in Risiko 25 dokumentierten Datensparsamkeit.
- Die eigentliche Rate-Limiting-_Policy_ (Schwellwerte, Sperrdauer, konkrete Fingerprint-Härtung) ist ausdrücklich HC-03.5-Scope, nicht Teil von HC-03.4.

**Status:** seit HC-03.5 adressiert — konkrete Rate-Limiting-Policy implementiert (`backend/src/modules/auth/domain/rateLimit.ts`): max. 5 fehlgeschlagene Versuche/15 Min. je Konto (nur Fehlschläge), max. 20 Versuche/15 Min. je Quelle (alle Versuche, bewusst asymmetrisch, siehe `docs/fortschritt/HC-03.5.md`). Kein dauerhaftes Lockout, rein zeitbasiert. Siehe auch Risiko 25 (unbegrenztes Wachstum von `login_attempts`), seit HC-03.5 ebenfalls adressiert.

### 32. CSRF-Token erzeugt, aber noch nicht geprüft

**Risiko:** Seit HC-03.4 wird bei jedem Login ein CSRF-Token erzeugt und dessen Hash in `sessions.csrf_token_hash` gespeichert (`backend/src/modules/auth/domain/csrfToken.ts`), das Klartext-Token geht in den Login-Response-Body. Eine tatsächliche Prüfung eingehender Anfragen gegen dieses Token existiert absichtlich noch nicht (siehe Kommentar in `csrfToken.ts`, keine `verifyCsrfToken`-Funktion).

**Bewertung:** Aktuell keine ausnutzbare Lücke, da außer dem Login selbst (dem inhärent credential-etablierenden Schritt) noch kein zustandsändernder, CSRF-verwundbarer Endpunkt existiert (`logout`/`logout-all` sind zwar zustandsändernd, aber ohne Gesundheitsdatenbezug und bereits sitzungsgeschützt). Dies ist eine Vorwärtsabhängigkeit für HC-03.5, keine aktuelle Schwachstelle.

**Maßnahmen:**

- Token-Erzeugung und -Speicherung bereits jetzt korrekt implementiert und automatisiert getestet, damit HC-03.5 direkt auf einer funktionierenden Grundlage aufbauen kann.
- Keine `verifyCsrfToken`-Funktion vor HC-03.5 hinzufügen, um keinen unvollständigen/ungetesteten Prüfpfad im Code zu haben.

**Status:** seit HC-03.5 adressiert — `csrfCheckMiddleware`/`domain/csrfVerification.ts` prüfen das `X-CSRF-Token`, zeitkonstant per `crypto.timingSafeEqual`, für `logout`/`logout-all`. Login-CSRF (Schutz des Login-Endpunkts selbst, der noch kein Sitzungstoken hat) zusätzlich über `originCheckMiddleware` (Origin-/Referer-Host-Abgleich).

### 33. Gleitendes Idle-Fenster erzeugt einen Datenbank-Schreibzugriff pro authentifizierter Anfrage

**Risiko:** `sessionCheckMiddleware` ruft bei jeder gültigen Sitzung `SessionRepository.touch` auf, um das Idle-Fenster zu verlängern — das bedeutet einen `UPDATE` auf `sessions` bei praktisch jeder authentifizierten Anfrage, nicht nur bei tatsächlicher fachlicher Aktivität.

**Maßnahmen:**

- Für den aktuellen Einzelnutzerbetrieb (SQLite, ein gleichzeitiger Schreibvorgang, siehe Risiko 11) ist die zusätzliche Schreiblast bei realistischer Nutzungsfrequenz vernachlässigbar.
- Der Schreibzugriff ist ein einzelnes, indiziertes `UPDATE` über den Primärschlüssel, keine teure Operation.
- Keine Drosselung (z. B. „nur alle N Minuten aktualisieren“) eingeführt, um das Idle-Timeout-Verhalten nicht zu verkomplizieren, solange kein konkreter Performance-Bedarf erkennbar ist.

**Status:** akzeptiertes Restrisiko für den aktuellen Einzelnutzerbetrieb, bei einer späteren Mehrbenutzererweiterung (siehe Risiko 11) neu zu bewerten.

### 34. `req.ip` als Fingerprint-Quelle ohne konfiguriertes `trust proxy`

**Risiko:** `loginService` verwendet `req.ip` als Grundlage des Quell-Fingerprints (`sourceFingerprint`). Express ermittelt `req.ip` bei aktivierter `trust proxy`-Einstellung aus dem `X-Forwarded-For`-Header, andernfalls aus der direkten Socket-Verbindung. `backend/src/server.ts`/`backend/src/config/index.ts` setzen `trust proxy` aktuell nicht — läuft HealthChron produktiv hinter einem Reverse Proxy (z. B. in einer Docker-/Selbsthosting-Umgebung mit vorgeschaltetem nginx/Traefik), würde `req.ip` konstant die IP-Adresse des Proxys liefern, nicht die tatsächliche Client-IP.

**Maßnahmen:**

- Für die reine, in HC-03.4 implementierte Protokollierung (kein Rate Limiting basiert bereits darauf) noch ohne funktionale Auswirkung.
- Vor HC-03.5 (Rate-Limiting-Policy auf Basis der Fingerprints) zu klären: `trust proxy` explizit konfigurieren, falls HealthChron produktiv hinter einem Reverse Proxy betrieben wird, sonst wäre die IP-basierte Fingerprint-Komponente für alle Anfragen identisch und damit wirkungslos.

**Status:** seit HC-03.5 adressiert — `HEALTHCHRON_TRUST_PROXY` (`config/index.ts`) steuert Express' `trust proxy` strikt validiert (Default `false`, `"true"` explizit abgelehnt). Fingerprint (Rate Limiting) und `req.ip` nutzen dieselbe, zentral ermittelte Quelle. Korrekte Konfiguration im tatsächlichen Deployment (falls hinter einem Reverse Proxy betrieben) bleibt Betreiberaufgabe (siehe Risiko 37).

## Ergänzte Risiken nach HC-03.5 (CSRF, Rate Limiting und Sicherheitsheader)

### 35. Fehlender zusammengesetzter Index für `countRecentAttempts`

**Risiko:** `LoginAttemptRepository.countRecentAttempts` filtert nach `source_fingerprint` und `attempted_at`, die Tabelle hat dafür aber nur Einzelspalten-Indizes, keinen zusammengesetzten `(source_fingerprint, attempted_at)`-Index. Bei sehr vielen Zeilen könnte die Abfrage langsamer als nötig werden.

**Maßnahmen:**

- Bewusste Chief-Architect-Entscheidung, keine Migration dafür anzulegen: Einzelnutzerbetrieb (ADR-004) und die neue Bereinigungs-CLI (`auth:cleanup`, Risiken 25/27) begrenzen die Tabellengröße strukturell.
- Ein zusammengesetzter Index bliebe eine Optimierung ohne aktuellen Bedarfsnachweis („keine Migration aus Bequemlichkeit", vgl. bereits bestehende Projektkonvention).

**Status:** akzeptierte Performance-Entscheidung, keine offene Lücke. Neubewertung bei konkret beobachteter Verlangsamung oder bei einer künftigen Mehrbenutzererweiterung.

### 36. Bereinigung erfordert vom Betreiber selbst eingerichteten Cron-Job

**Risiko:** `npm run auth:cleanup` (siehe Risiken 25/27) löscht alte `login_attempts`/`sessions` nur bei tatsächlichem Aufruf. Ohne einen vom Betreiber eingerichteten periodischen Aufruf (z. B. System-Cron) wachsen beide Tabellen weiterhin unbegrenzt — die Risiken 25/27 gelten dann nur auf dem Papier als geschlossen.

**Maßnahmen:**

- Bewusst kein eingebauter Scheduler (ADR-006, keine neue Abhängigkeit wie `node-cron` ohne konkreten Bedarf) — der Befehl selbst ist vollständig implementiert und getestet.
- Dokumentiert in `docs/fortschritt/HC-03.5.md`, damit die Betreiber-Verantwortung nicht implizit bleibt.

**Status:** akzeptiertes Restrisiko, abhängig vom tatsächlichen Betrieb. Neubewertung, falls HealthChron einen eigenen Hintergrunddienst/Scheduler für andere Zwecke erhält (dann könnte die Bereinigung dort mit aufgenommen werden).

### 37. `HEALTHCHRON_TRUST_PROXY`-Fehlkonfiguration durch den Betreiber

**Risiko:** Obwohl `loadConfig` ein pauschales `"true"` ablehnt (siehe Risiko 34), kann der Betreiber `HEALTHCHRON_TRUST_PROXY` dennoch zu großzügig setzen (z. B. eine zu weite CIDR-Liste oder eine zu hohe Hop-Anzahl für die tatsächliche Infrastruktur) und dadurch `X-Forwarded-For`-Fälschung durch einen Client ermöglichen, der das quellbasierte Rate Limiting untergräbt.

**Maßnahmen:**

- Strikte Validierung der Eingabeform verhindert zumindest offensichtliche Fehleingaben (`ConfigValidationError` bei ungültigem Format).
- Sicherer Default (`false`) — ohne explizite Konfiguration besteht dieses Risiko nicht.

**Status:** akzeptiertes Restrisiko, liegt in der Verantwortung der konkreten Deployment-Konfiguration, nicht im Code selbst behebbar.

### 38. Kein Weg, ein CSRF-Token ohne erneuten Login erneut zu erhalten

**Risiko:** `GET /api/auth/session` liefert nur `{user}`, kein CSRF-Token. Ein Client mit noch gültiger Sitzung (z. B. nach einem Seiten-Reload) hat damit keinen Weg, an ein aktuelles CSRF-Token zu gelangen, ohne sich erneut anzumelden.

**Maßnahmen:**

- Bewusst nicht in HC-03.5 gelöst: Es existiert noch keine Frontend-Auth-Oberfläche (`frontend/src/` hat keinerlei Login-UI), die konkrete Persistenzstrategie für das CSRF-Token auf Client-Seite hängt von einer noch nicht getroffenen Frontend-Architekturentscheidung ab.
- Verschoben auf den Roadmap-Schritt, der die Frontend-Auth-Oberfläche baut.

**Status:** offen, bewusste Scope-Grenze, kein HC-03.5-Mangel.

### 39. Race Condition zwischen Rate-Limit-Zählung und Protokollierung bei parallelen Login-Versuchen

**Risiko:** `login()` liest `countRecentFailures`/`countRecentAttempts` synchron, prüft die Schwellenwerte und schreibt den `login_attempts`-Eintrag erst nach dem asynchronen `verifyPassword`-Aufruf (Argon2id). Mehrere gleichzeitig eintreffende Login-Anfragen können dadurch alle denselben (noch nicht aktualisierten) Zählerstand lesen, bevor eine von ihnen ihren Eintrag schreibt.

**Ursprüngliche Einschätzung (Gegenprüfung 1) war zu milde:** Als „eng begrenzt" dokumentiert. Eine erneute, genauere Prüfung ergab: Die Überschreitung ist nicht auf 1–2 zusätzliche Versuche begrenzt, sondern entspricht der Anzahl an Requests, die der Node-Prozess (Einzelthread, synchrone `better-sqlite3`-Zähler-Reads im Mikrosekundenbereich) innerhalb der Dauer einer einzelnen Argon2id-Prüfung (zweistellige bis niedrige dreistellige Millisekunden je nach Hardware) noch annehmen und einlesen kann, bevor der erste zugehörige Schreibzugriff aus demselben Anfrageschub landet — realistisch eine zweistellige bis niedrige dreistellige Anzahl pro gezieltem, hochparallelem Anfrageschub, nicht nur 1–2.

**Fix (HC-03.5-Nacharbeit):** Ein In-Prozess-Reservierungszähler (`backend/src/modules/auth/domain/inFlightAttempts.ts`) schließt die Lücke für den Einzelinstanz-Betrieb vollständig: `login()` reserviert synchron vor dem `await verifyPassword(...)` einen Platz je Konto- und Quell-Fingerprint (`inFlightUserFailures`/`inFlightSourceAttempts`, addiert zum DB-Zählerstand bei der Schwellenwertprüfung) und gibt die Reservierung unmittelbar vor dem DB-Write wieder frei — ohne dazwischenliegenden `await`, also ohne erneutes Zeitfenster. Da JavaScript in Node.js einen einzelnen Thread für synchronen Code verwendet, ist diese Reservierung für alle innerhalb desselben Prozesses gleichzeitig eintreffenden Anfragen atomar. Weder die Append-only-Eigenschaft von `login_attempts` noch die Reihenfolge „Rate-Limit-Prüfung vor Argon2id" wurden dafür verändert. Bewusst in Kauf genommener Nebeneffekt: `inFlightUserFailures` reserviert optimistisch, als würde der Versuch fehlschlagen (der tatsächliche Ausgang ist zum Reservierungszeitpunkt noch nicht bekannt) — mehrere echt gleichzeitige, letztlich erfolgreiche Login-Versuche desselben Kontos könnten dadurch in seltenen Fällen einen der Versuche vorübergehend als rate-limitiert ablehnen. Automatisiert regressionsgetestet (`backend/tests/integration/auth/loginService.test.ts`, zwei neue Tests mit `Promise.all` über 8 echt gleichzeitige Versuche, deterministisch geprüft gegen die konfigurierte Schwelle).

**Bekannte Grenze des Fixes:** Wirkt ausschließlich innerhalb eines einzelnen Node-Prozesses (siehe ADR-004, Single-Instance-Betrieb) — bei einer künftigen Mehrinstanz-Erweiterung reicht der In-Memory-Zähler allein nicht mehr aus (analog zu Risiko 11).

**Status:** behoben seit dieser HC-03.5-Nacharbeit (Chief-Architect-Entscheidung nach erneuter Prüfung auf explizite Nutzeranfrage, korrigiert die ursprüngliche Unterschätzung der Schwere durch Gegenprüfung 1).
