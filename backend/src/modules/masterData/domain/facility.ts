import type { FacilityType } from "../../../database/schema";
import type { SortDirection } from "./pagination";
import type { CreateAddressInput } from "./address";

export type { FacilityType };

export interface MedicalFacility {
  id: string;
  name: string;
  facilityType: FacilityType;
  addressId: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  notes: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface CreateFacilityInput {
  name: string;
  facilityType: FacilityType;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  notes?: string | null;
}

/**
 * `address` ist optional: eine Einrichtung kann ohne erfasste Adresse
 * angelegt werden (siehe docs/specs/Stammdaten.md, `medical_facilities`).
 * Wird sie angegeben, legt `createWithAddress` Einrichtung und Adresse in
 * einer Transaktion an (siehe Auftrag Abschnitt 12).
 */
export interface CreateFacilityWithAddressInput {
  facility: CreateFacilityInput;
  address?: CreateAddressInput;
}

export interface UpdateFacilityInput {
  name?: string;
  facilityType?: FacilityType;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  notes?: string | null;
}

export interface FacilityFilter {
  /** Freitextsuche über den Namen. */
  searchText?: string;
  facilityType?: FacilityType;
  city?: string;
  postalCode?: string;
  active?: boolean;
  doctorId?: string;
}

export type FacilitySortField = "name" | "city" | "updatedAt" | "active";

export interface FacilitySort {
  field: FacilitySortField;
  direction: SortDirection;
}
