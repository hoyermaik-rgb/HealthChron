import type {
  addresses,
  doctorFacilityAssignments,
  doctorSpecialties,
  doctors,
  medicalFacilities,
  specialties,
} from "../../../database/schema";
import type { Address } from "../domain/address";
import { deriveDisplayName, type Doctor } from "../domain/doctor";
import type { MedicalFacility } from "../domain/facility";
import type { Specialty } from "../domain/specialty";
import type { DoctorFacilityAssignment, DoctorSpecialty } from "../domain/assignments";

/**
 * Reine Zeile-zu-Domain-Abbildungen, von mehreren Repositories gemeinsam
 * genutzt (z. B. `DoctorRepository.getDetails`, das Fachrichtungs- und
 * Einrichtungszeilen mit abbildet). Bewusst einfache Funktionen statt einer
 * generischen `BaseRepository`-Abstraktion (siehe Auftrag Abschnitt 5).
 */

export function toAddress(row: typeof addresses.$inferSelect): Address {
  return {
    id: row.id,
    street: row.street,
    houseNumber: row.houseNumber,
    postalCode: row.postalCode,
    city: row.city,
    countryCode: row.countryCode,
    additionalInformation: row.additionalInformation,
    latitude: row.latitude,
    longitude: row.longitude,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function toSpecialty(row: typeof specialties.$inferSelect): Specialty {
  return {
    id: row.id,
    name: row.name,
    normalizedName: row.normalizedName,
    description: row.description,
    active: row.active,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function toDoctor(row: typeof doctors.$inferSelect): Doctor {
  return {
    id: row.id,
    title: row.title,
    firstName: row.firstName,
    lastName: row.lastName,
    displayName: row.displayName,
    effectiveDisplayName:
      row.displayName ?? deriveDisplayName(row.title, row.firstName, row.lastName),
    phone: row.phone,
    email: row.email,
    notes: row.notes,
    uiColor: row.uiColor,
    active: row.active,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    archivedAt: row.archivedAt,
  };
}

export function toMedicalFacility(row: typeof medicalFacilities.$inferSelect): MedicalFacility {
  return {
    id: row.id,
    name: row.name,
    facilityType: row.facilityType,
    addressId: row.addressId,
    phone: row.phone,
    email: row.email,
    website: row.website,
    notes: row.notes,
    active: row.active,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    archivedAt: row.archivedAt,
  };
}

export function toDoctorSpecialty(row: typeof doctorSpecialties.$inferSelect): DoctorSpecialty {
  return {
    id: row.id,
    doctorId: row.doctorId,
    specialtyId: row.specialtyId,
    isPrimary: row.isPrimary,
    createdAt: row.createdAt,
  };
}

export function toDoctorFacilityAssignment(
  row: typeof doctorFacilityAssignments.$inferSelect,
): DoctorFacilityAssignment {
  return {
    id: row.id,
    doctorId: row.doctorId,
    facilityId: row.facilityId,
    isPrimary: row.isPrimary,
    validFrom: row.validFrom,
    validUntil: row.validUntil,
    phone: row.phone,
    email: row.email,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
