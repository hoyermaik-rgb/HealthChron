import type { AppDb } from "../../../database/connection";
import { AddressRepository } from "./addressRepository";
import { SpecialtyRepository } from "./specialtyRepository";
import { DoctorRepository } from "./doctorRepository";
import { FacilityRepository } from "./facilityRepository";
import { DoctorSpecialtyRepository } from "./doctorSpecialtyRepository";
import { DoctorFacilityRepository } from "./doctorFacilityRepository";

export { AddressRepository } from "./addressRepository";
export { SpecialtyRepository } from "./specialtyRepository";
export { DoctorRepository } from "./doctorRepository";
export { FacilityRepository } from "./facilityRepository";
export { DoctorSpecialtyRepository } from "./doctorSpecialtyRepository";
export { DoctorFacilityRepository } from "./doctorFacilityRepository";

export interface MasterDataRepositories {
  addresses: AddressRepository;
  specialties: SpecialtyRepository;
  doctors: DoctorRepository;
  facilities: FacilityRepository;
  doctorSpecialties: DoctorSpecialtyRepository;
  doctorFacilityAssignments: DoctorFacilityRepository;
}

/**
 * Bündelt alle Stammdaten-Repositories für eine gegebene Datenbankverbindung
 * (HC-02.4). Keine gemeinsame Basisklasse (siehe Auftrag Abschnitt 5) — nur
 * ein einfacher Konstruktions-Helfer.
 */
export function createMasterDataRepositories(db: AppDb): MasterDataRepositories {
  return {
    addresses: new AddressRepository(db),
    specialties: new SpecialtyRepository(db),
    doctors: new DoctorRepository(db),
    facilities: new FacilityRepository(db),
    doctorSpecialties: new DoctorSpecialtyRepository(db),
    doctorFacilityAssignments: new DoctorFacilityRepository(db),
  };
}
