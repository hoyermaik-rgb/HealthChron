import type { SortDirection } from "./pagination";

/**
 * Domain-Vertrag für Adressen (HC-02.4). Bewusst kein Re-Export des
 * Drizzle-Zeilentyps aus `backend/src/database/schema/addresses.ts` (siehe
 * Auftrag Abschnitt 4/6) — dieses Interface ist die stabile öffentliche
 * Schnittstelle der Datenzugriffsschicht.
 */
export interface Address {
  id: string;
  street: string;
  houseNumber: string;
  postalCode: string;
  city: string;
  countryCode: string;
  additionalInformation: string | null;
  latitude: number | null;
  longitude: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAddressInput {
  street: string;
  houseNumber: string;
  postalCode: string;
  city: string;
  countryCode: string;
  additionalInformation?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

/**
 * Teilweise Aktualisierung: nur angegebene Felder werden geändert. Ein Feld
 * gilt als "angegeben", wenn der Schlüssel im übergebenen Objekt vorhanden
 * ist (auch mit dem Wert `null`), nicht bereits, wenn er nur `undefined` ist.
 */
export type UpdateAddressInput = Partial<CreateAddressInput>;

export interface AddressFilter {
  city?: string;
  postalCode?: string;
  countryCode?: string;
}

export type AddressSortField = "city" | "postalCode" | "updatedAt";

export interface AddressSort {
  field: AddressSortField;
  direction: SortDirection;
}
