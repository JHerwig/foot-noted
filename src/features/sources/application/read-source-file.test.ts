import { describe, expect, it } from "vitest";
import { readSourceFile } from "./read-source-file";

const SOURCE_ID = "6f0c1d52-6c52-4f4c-9d57-0d2f7a0f2a11";
const BYTES = new Uint8Array([1, 2, 3]);

type Stored = { id: string; storagePath: string; status: string; name: string };

function setUp(source: Stored | null, file: Uint8Array | null = BYTES) {
  const lookups: [string, string][] = [];
  return {
    lookups,
    ctx: {
      ownerId: "owner",
      sources: {
        async findOwned(id: string, ownerId: string) {
          lookups.push([id, ownerId]);
          return source;
        },
      },
      files: { download: async () => file },
    },
  };
}

const ready: Stored = { id: SOURCE_ID, storagePath: "o/n/s.pdf", status: "ready", name: "A.pdf" };

describe("readSourceFile", () => {
  it("returns the file of a ready source of the owner", async () => {
    const { ctx, lookups } = setUp(ready);

    expect(await readSourceFile(SOURCE_ID, ctx as never)).toEqual({
      status: "found",
      bytes: BYTES,
      name: "A.pdf",
    });
    expect(lookups).toEqual([[SOURCE_ID, "owner"]]);
  });

  it("does not know a source that is not the owner's", async () => {
    const { ctx } = setUp(null);

    expect(await readSourceFile(SOURCE_ID, ctx as never)).toEqual({ status: "not-found" });
  });

  it("does not hand out a source that is not ready", async () => {
    for (const status of ["uploading", "processing", "failed"]) {
      const { ctx } = setUp({ ...ready, status });

      expect(await readSourceFile(SOURCE_ID, ctx as never)).toEqual({ status: "not-found" });
    }
  });

  it("does not look anything up for an id that is no uuid", async () => {
    const { ctx, lookups } = setUp(ready);

    expect(await readSourceFile("../etc", ctx as never)).toEqual({ status: "not-found" });
    expect(lookups).toEqual([]);
  });

  it("reports a file that is missing in the storage", async () => {
    const { ctx } = setUp(ready, null);

    expect(await readSourceFile(SOURCE_ID, ctx as never)).toEqual({ status: "not-found" });
  });

  it("reports a storage that fails", async () => {
    const { ctx } = setUp(ready);
    ctx.files.download = async () => {
      throw new Error("down");
    };

    expect(await readSourceFile(SOURCE_ID, ctx as never)).toEqual({ status: "unavailable" });
  });
});
