import { and, asc, desc, eq } from "drizzle-orm";
import type { AppDb } from "../../../database/connection";
import { withTransaction } from "../../../database/transactions";
import { doctorSpecialties, doctors, specialties } from "../../../database/schema";
import { generateId } from "../../../services/id";
import { nowIso } from "../../../services/time";
import type { AssignSpecialtyInput, DoctorSpecialty } from "../domain/assignments";
import {
  ConflictError,
  InvalidStateError,
  NotFoundError,
  mapDatabaseError,
} from "../domain/errors";
import { toDoctorSpecialty } from "./mappers";

/**
 * Datenzugriff für `doctor_specialties` (HC-02.4, Auftrag Abschnitt 13).
 * Reine Verknüpfungstabelle ohne eigene Historie: `remove` löscht hart
 * (siehe docs/specs/Stammdaten.md, "Archivierung und Löschung").
 */
export class DoctorSpecialtyRepository {
  constructor(private readonly db: AppDb) {}

  assign(input: AssignSpecialtyInput): DoctorSpecialty {
    const { doctorId, specialtyId } = input;
    const isPrimary = input.isPrimary ?? false;

    return withTransaction(this.db, (tx) => {
      const doctor = tx
        .select({ id: doctors.id })
        .from(doctors)
        .where(eq(doctors.id, doctorId))
        .get();
      if (!doctor) {
        throw new NotFoundError("Doctor", doctorId);
      }

      const specialty = tx.select().from(specialties).where(eq(specialties.id, specialtyId)).get();
      if (!specialty) {
        throw new NotFoundError("Specialty", specialtyId);
      }
      if (!specialty.active) {
        throw new InvalidStateError(
          `Specialty with id "${specialtyId}" is deactivated and cannot be newly assigned`,
        );
      }

      const existing = tx
        .select({ id: doctorSpecialties.id })
        .from(doctorSpecialties)
        .where(
          and(
            eq(doctorSpecialties.doctorId, doctorId),
            eq(doctorSpecialties.specialtyId, specialtyId),
          ),
        )
        .get();
      if (existing) {
        throw new ConflictError(
          `Doctor "${doctorId}" is already assigned to specialty "${specialtyId}"`,
        );
      }

      const id = generateId();
      const timestamp = nowIso();

      try {
        if (isPrimary) {
          tx.update(doctorSpecialties)
            .set({ isPrimary: false })
            .where(
              and(eq(doctorSpecialties.doctorId, doctorId), eq(doctorSpecialties.isPrimary, true)),
            )
            .run();
        }

        tx.insert(doctorSpecialties)
          .values({ id, doctorId, specialtyId, isPrimary, createdAt: timestamp })
          .run();
      } catch (error) {
        throw mapDatabaseError(error, "DoctorSpecialtyRepository.assign");
      }

      const row = tx.select().from(doctorSpecialties).where(eq(doctorSpecialties.id, id)).get();
      if (!row) {
        throw new NotFoundError("DoctorSpecialty", id);
      }
      return toDoctorSpecialty(row);
    });
  }

  remove(id: string): void {
    const row = this.db
      .select({ id: doctorSpecialties.id })
      .from(doctorSpecialties)
      .where(eq(doctorSpecialties.id, id))
      .get();
    if (!row) {
      throw new NotFoundError("DoctorSpecialty", id);
    }

    try {
      this.db.delete(doctorSpecialties).where(eq(doctorSpecialties.id, id)).run();
    } catch (error) {
      throw mapDatabaseError(error, "DoctorSpecialtyRepository.remove");
    }
  }

  listForDoctor(doctorId: string): DoctorSpecialty[] {
    const rows = this.db
      .select()
      .from(doctorSpecialties)
      .where(eq(doctorSpecialties.doctorId, doctorId))
      .orderBy(desc(doctorSpecialties.isPrimary), asc(doctorSpecialties.id))
      .all();
    return rows.map(toDoctorSpecialty);
  }

  /**
   * Setzt eine bestehende Zuordnung als primär: transaktional wird zunächst
   * die bisherige primäre Fachrichtung des Arztes zurückgesetzt, danach die
   * gewünschte Zuordnung markiert (Auftrag Abschnitt 13). Die
   * Datenbank sichert zusätzlich per partiellem Unique-Index ab, dass
   * höchstens eine Zeile je Arzt `is_primary = 1` hat (HC-02.2).
   */
  setPrimary(id: string): DoctorSpecialty {
    return withTransaction(this.db, (tx) => {
      const row = tx.select().from(doctorSpecialties).where(eq(doctorSpecialties.id, id)).get();
      if (!row) {
        throw new NotFoundError("DoctorSpecialty", id);
      }

      try {
        tx.update(doctorSpecialties)
          .set({ isPrimary: false })
          .where(
            and(
              eq(doctorSpecialties.doctorId, row.doctorId),
              eq(doctorSpecialties.isPrimary, true),
            ),
          )
          .run();

        tx.update(doctorSpecialties)
          .set({ isPrimary: true })
          .where(eq(doctorSpecialties.id, id))
          .run();
      } catch (error) {
        throw mapDatabaseError(error, "DoctorSpecialtyRepository.setPrimary");
      }

      const updated = tx.select().from(doctorSpecialties).where(eq(doctorSpecialties.id, id)).get();
      if (!updated) {
        throw new NotFoundError("DoctorSpecialty", id);
      }
      return toDoctorSpecialty(updated);
    });
  }
}
