import { sql } from "drizzle-orm";
import { check, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Eigenständiges, wiederverwendbares Adressobjekt (HC-02.1, docs/specs/Stammdaten.md).
 *
 * Adressen werden in HC-02 nicht global dedupliziert: jede Einrichtung
 * referenziert ihre eigene Zeile. Bei einer Adressänderung wird eine neue
 * Zeile angelegt statt die bestehende zu überschreiben (siehe
 * medical_facilities.address_id) — Grundlage für einen späteren historischen
 * Adress-Snapshot (offene Frage, siehe Spezifikation).
 *
 * house_number/postal_code bewusst TEXT, kein INTEGER (siehe Spezifikation,
 * Abschnitt "Adressmodell"). country_code: ISO-3166-1 alpha-2, kein
 * Datenbank-Default — "DE" ist höchstens ein späterer UI-Vorschlagswert.
 * Koordinaten optional, keine Geocoding-Abhängigkeit in HC-02.
 */
export const addresses = sqliteTable(
  "addresses",
  {
    id: text("id").primaryKey(),
    street: text("street").notNull(),
    houseNumber: text("house_number").notNull(),
    postalCode: text("postal_code").notNull(),
    city: text("city").notNull(),
    countryCode: text("country_code").notNull(),
    additionalInformation: text("additional_information"),
    latitude: real("latitude"),
    longitude: real("longitude"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    check("addresses_country_code_iso3166_alpha2", sql`length(${table.countryCode}) = 2`),
    check(
      "addresses_latitude_range",
      sql`${table.latitude} IS NULL OR (${table.latitude} BETWEEN -90 AND 90)`,
    ),
    check(
      "addresses_longitude_range",
      sql`${table.longitude} IS NULL OR (${table.longitude} BETWEEN -180 AND 180)`,
    ),
  ],
);
