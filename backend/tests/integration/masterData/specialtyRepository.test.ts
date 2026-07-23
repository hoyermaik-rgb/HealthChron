import { describe, it, expect, afterEach } from "vitest";
import { createMigratedTestDatabase } from "../helpers/testDatabase";
import { SpecialtyRepository } from "../../../src/modules/masterData/repositories/specialtyRepository";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../../src/modules/masterData/domain/errors";

describe("SpecialtyRepository", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  function repo(): SpecialtyRepository {
    return new SpecialtyRepository(handle!.db);
  }

  it("creates a specialty and derives normalizedName", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create({ name: "  Orthopädie  " });

    expect(created.name).toBe("  Orthopädie  ");
    expect(created.normalizedName).toBe("orthopädie");
    expect(created.active).toBe(true);
  });

  it("ignores a caller-supplied normalizedName since the input type has none", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create({ name: "Kardiologie" });
    expect(created.normalizedName).toBe("kardiologie");
  });

  it("rejects a duplicate normalized name", () => {
    handle = createMigratedTestDatabase();
    repo().create({ name: "Orthopädie" });
    expect(() => repo().create({ name: "ORTHOPÄDIE" })).toThrow(ConflictError);
  });

  it("rejects an empty name", () => {
    handle = createMigratedTestDatabase();
    expect(() => repo().create({ name: "   " })).toThrow(ValidationError);
  });

  it("finds a specialty by normalized name", () => {
    handle = createMigratedTestDatabase();
    repo().create({ name: "Radiologie" });
    expect(repo().getByNormalizedName("radiologie")?.name).toBe("Radiologie");
    expect(repo().getByNormalizedName("unknown")).toBeUndefined();
  });

  it("updates the name and re-derives normalizedName", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create({ name: "Radiologie" });
    const updated = repo().update(created.id, { name: "Nuklearmedizin" });
    expect(updated.name).toBe("Nuklearmedizin");
    expect(updated.normalizedName).toBe("nuklearmedizin");
  });

  it("rejects an update that would create a duplicate normalized name", () => {
    handle = createMigratedTestDatabase();
    repo().create({ name: "Radiologie" });
    const second = repo().create({ name: "Nuklearmedizin" });
    expect(() => repo().update(second.id, { name: "Radiologie" })).toThrow(ConflictError);
  });

  it("allows updating a specialty to its own unchanged name", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create({ name: "Radiologie" });
    expect(() => repo().update(created.id, { name: "Radiologie" })).not.toThrow();
  });

  it("deactivates and reactivates a specialty instead of archiving it", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create({ name: "Radiologie" });

    const deactivated = repo().setActive(created.id, false);
    expect(deactivated.active).toBe(false);

    const reactivated = repo().setActive(created.id, true);
    expect(reactivated.active).toBe(true);
  });

  it("keeps a deactivated specialty readable", () => {
    handle = createMigratedTestDatabase();
    const created = repo().create({ name: "Radiologie" });
    repo().setActive(created.id, false);

    expect(repo().getById(created.id).active).toBe(false);
    expect(repo().list({ active: false }).total).toBe(1);
  });

  it("throws NotFoundError for an unknown id", () => {
    handle = createMigratedTestDatabase();
    expect(() => repo().getById("unknown-id")).toThrow(NotFoundError);
    expect(() => repo().setActive("unknown-id", false)).toThrow(NotFoundError);
  });

  it("filters by active state and search text", () => {
    handle = createMigratedTestDatabase();
    repo().create({ name: "Radiologie" });
    const inactive = repo().create({ name: "Nuklearmedizin" });
    repo().setActive(inactive.id, false);

    expect(repo().list({ active: true }).total).toBe(1);
    expect(repo().list({ active: false }).total).toBe(1);
    expect(repo().list({ searchText: "Radio" }).total).toBe(1);
  });
});
