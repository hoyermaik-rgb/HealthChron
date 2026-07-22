import { describe, it, expect, afterEach } from "vitest";
import { eq } from "drizzle-orm";
import { createMigratedTestDatabase } from "./helpers/testDatabase";
import { withTransaction } from "../../src/database/transactions";
import { settings } from "../../src/database/schema/settings";
import { generateId } from "../../src/services/id";
import { nowIso } from "../../src/services/time";

describe("withTransaction", () => {
  let handle: ReturnType<typeof createMigratedTestDatabase> | undefined;

  afterEach(() => {
    handle?.cleanup();
    handle = undefined;
  });

  it("commits all writes when the callback succeeds", () => {
    handle = createMigratedTestDatabase();
    const id = generateId();
    const timestamp = nowIso();

    withTransaction(handle.db, (tx) => {
      tx.insert(settings)
        .values({
          id,
          key: "technical_test_commit",
          value: "1",
          valueType: "number",
          createdAt: timestamp,
          updatedAt: timestamp,
        })
        .run();
    });

    const rows = handle.db.select().from(settings).where(eq(settings.id, id)).all();
    expect(rows).toHaveLength(1);
  });

  it("rolls back all writes when the callback throws", () => {
    handle = createMigratedTestDatabase();
    const id = generateId();
    const timestamp = nowIso();

    expect(() =>
      withTransaction(handle!.db, (tx) => {
        tx.insert(settings)
          .values({
            id,
            key: "technical_test_rollback",
            value: "1",
            valueType: "number",
            createdAt: timestamp,
            updatedAt: timestamp,
          })
          .run();
        throw new Error("intentional rollback trigger");
      }),
    ).toThrow("intentional rollback trigger");

    const rows = handle.db.select().from(settings).where(eq(settings.id, id)).all();
    expect(rows).toHaveLength(0);
  });
});
