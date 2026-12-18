import { describe, expect, it } from "vitest";
import { deleteSource } from "./delete-source";
import type { SourceRecord } from "./upload-source";

const OWNER = "11111111-1111-4111-8111-111111111111";
const STRANGER = "22222222-2222-4222-8222-222222222222";
const SOURCE_ID = "33333333-3333-4333-8333-333333333333";

const record: SourceRecord = {
  id: SOURCE_ID,
  notebookId: "44444444-4444-4444-8444-444444444444",
  name: "Skript",
  status: "ready",
  sizeBytes: 100,
  storagePath: "owner/notebook/source.pdf",
};

function setup(failing?: "storage" | "database") {
  const events: string[] = [];
  const ctx = {
    ownerId: OWNER,
    sources: {
      findOwned: (id: string, ownerId: string) =>
        Promise.resolve(id === SOURCE_ID && ownerId === OWNER ? record : null),
      remove(id: string) {
        if (failing === "database") return Promise.reject(new Error("db"));
        events.push(`row:${id}`);
        return Promise.resolve();
      },
    },
    storage: {
      remove(path: string) {
        if (failing === "storage") return Promise.reject(new Error("storage"));
        events.push(`file:${path}`);
        return Promise.resolve();
      },
    },
  };
  return { ctx, events };
}

describe("deleteSource", () => {
  it("removes the file first and then the source", async () => {
    const { ctx, events } = setup();

    expect(await deleteSource(SOURCE_ID, ctx)).toEqual({ status: "deleted" });
    expect(events).toEqual([`file:${record.storagePath}`, `row:${SOURCE_ID}`]);
  });

  it("keeps the source when its file cannot be removed", async () => {
    const { ctx, events } = setup("storage");

    expect(await deleteSource(SOURCE_ID, ctx)).toEqual({ status: "unavailable" });
    expect(events).toEqual([]);
  });

  it("reports a database failure", async () => {
    const { ctx } = setup("database");

    expect(await deleteSource(SOURCE_ID, ctx)).toEqual({ status: "unavailable" });
  });

  it("does not touch the source of somebody else", async () => {
    const { ctx, events } = setup();

    expect(await deleteSource(SOURCE_ID, { ...ctx, ownerId: STRANGER })).toEqual({
      status: "not-found",
    });
    expect(events).toEqual([]);
  });

  it("does not look up an id that is not a UUID", async () => {
    const { ctx, events } = setup();

    expect(await deleteSource("nope", ctx)).toEqual({ status: "not-found" });
    expect(events).toEqual([]);
  });
});
