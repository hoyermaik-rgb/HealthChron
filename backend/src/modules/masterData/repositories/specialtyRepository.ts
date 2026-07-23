import { and, asc, desc, eq, like, sql, type SQL } from "drizzle-orm";
import type { AppDb } from "../../../database/connection";
import { specialties } from "../../../database/schema";
import { generateId } from "../../../services/id";
import { nowIso } from "../../../services/time";
import {
  normalizeSpecialtyName,
  type CreateSpecialtyInput,
  type Specialty,
  type SpecialtyFilter,
  type SpecialtySort,
  type UpdateSpecialtyInput,
} from "../domain/specialty";
import { ConflictError, NotFoundError, mapDatabaseError } from "../domain/errors";
import { resolvePageRequest, type PageRequest, type PageResult } from "../domain/pagination";
import { FIELD_MAX_LENGTH, requireNonEmpty, validateMaxLength } from "../domain/validation";
import { toSpecialty } from "./mappers";

/**
 * Datenzugriff für `specialties` (HC-02.4, Auftrag Abschnitt 10).
 * Fachrichtungen werden deaktiviert, nicht archiviert; ein deaktivierter
 * Datensatz bleibt über bestehende `doctor_specialties`-Einträge sichtbar.
 */
export class SpecialtyRepository {
  constructor(private readonly db: AppDb) {}

  create(input: CreateSpecialtyInput): Specialty {
    requireNonEmpty(input.name, "name", FIELD_MAX_LENGTH.shortText);
    if (input.description != null) {
      validateMaxLength(input.description, "description", FIELD_MAX_LENGTH.notes);
    }

    const normalizedName = normalizeSpecialtyName(input.name);
    this.rejectDuplicateNormalizedName(normalizedName);

    const id = generateId();
    const timestamp = nowIso();

    try {
      this.db
        .insert(specialties)
        .values({
          id,
          name: input.name,
          normalizedName,
          description: input.description ?? null,
          active: true,
          createdAt: timestamp,
          updatedAt: timestamp,
        })
        .run();
    } catch (error) {
      throw mapDatabaseError(error, "SpecialtyRepository.create");
    }

    return this.getById(id);
  }

  getById(id: string): Specialty {
    const row = this.db.select().from(specialties).where(eq(specialties.id, id)).get();
    if (!row) {
      throw new NotFoundError("Specialty", id);
    }
    return toSpecialty(row);
  }

  getByNormalizedName(normalizedName: string): Specialty | undefined {
    const row = this.db
      .select()
      .from(specialties)
      .where(eq(specialties.normalizedName, normalizedName))
      .get();
    return row ? toSpecialty(row) : undefined;
  }

  update(id: string, input: UpdateSpecialtyInput): Specialty {
    this.getById(id);

    if (input.name !== undefined) {
      requireNonEmpty(input.name, "name", FIELD_MAX_LENGTH.shortText);
    }
    if (input.description !== undefined && input.description !== null) {
      validateMaxLength(input.description, "description", FIELD_MAX_LENGTH.notes);
    }

    const values: Partial<typeof specialties.$inferInsert> = { updatedAt: nowIso() };
    if (input.name !== undefined) {
      const normalizedName = normalizeSpecialtyName(input.name);
      this.rejectDuplicateNormalizedName(normalizedName, id);
      values.name = input.name;
      values.normalizedName = normalizedName;
    }
    if ("description" in input) {
      values.description = input.description ?? null;
    }

    try {
      this.db.update(specialties).set(values).where(eq(specialties.id, id)).run();
    } catch (error) {
      throw mapDatabaseError(error, "SpecialtyRepository.update");
    }

    return this.getById(id);
  }

  setActive(id: string, active: boolean): Specialty {
    this.getById(id);
    try {
      this.db
        .update(specialties)
        .set({ active, updatedAt: nowIso() })
        .where(eq(specialties.id, id))
        .run();
    } catch (error) {
      throw mapDatabaseError(error, "SpecialtyRepository.setActive");
    }
    return this.getById(id);
  }

  list(
    filter: SpecialtyFilter = {},
    sort?: SpecialtySort,
    page?: PageRequest,
  ): PageResult<Specialty> {
    const { limit, offset } = resolvePageRequest(page);
    const where = buildSpecialtyWhere(filter);

    const sortColumn = sort?.field === "updatedAt" ? specialties.updatedAt : specialties.name;
    const direction = sort?.direction === "desc" ? desc : asc;

    const totalRow = this.db
      .select({ count: sql<number>`count(*)` })
      .from(specialties)
      .where(where)
      .get();
    const total = totalRow?.count ?? 0;

    const rows = this.db
      .select()
      .from(specialties)
      .where(where)
      .orderBy(direction(sortColumn), asc(specialties.id))
      .limit(limit)
      .offset(offset)
      .all();

    return { items: rows.map(toSpecialty), total, limit, offset };
  }

  private rejectDuplicateNormalizedName(normalizedName: string, excludeId?: string): void {
    const existing = this.getByNormalizedName(normalizedName);
    if (existing && existing.id !== excludeId) {
      throw new ConflictError(`Specialty with normalized name "${normalizedName}" already exists`);
    }
  }
}

function buildSpecialtyWhere(filter: SpecialtyFilter): SQL | undefined {
  const conditions: SQL[] = [];
  if (filter.active !== undefined) {
    conditions.push(eq(specialties.active, filter.active));
  }
  if (filter.searchText) {
    conditions.push(like(specialties.name, `%${filter.searchText}%`));
  }
  return conditions.length > 0 ? and(...conditions) : undefined;
}
