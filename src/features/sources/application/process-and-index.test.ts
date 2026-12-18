import { describe, expect, it } from "vitest";
import { processAndIndexSource } from "./process-and-index";
import type { ProcessSourceContext } from "./process-source";
import type { IndexStore } from "./index-source";

const OWNER = "11111111-1111-4111-8111-111111111111";
const SOURCE_ID = "33333333-3333-4333-8333-333333333333";

function context(extracted: boolean) {
  const indexed: string[] = [];
  const ctx: ProcessSourceContext & { index: IndexStore } = {
    ownerId: OWNER,
    sources: {
      findOwned: () =>
        Promise.resolve({
          id: SOURCE_ID,
          notebookId: "n",
          name: "Skript",
          status: "processing" as const,
          sizeBytes: 1,
          storagePath: "p",
        }),
    },
    files: { download: () => Promise.resolve(new Uint8Array([1])) },
    extractor: {
      extract: () =>
        Promise.resolve(
          extracted
            ? {
                status: "extracted" as const,
                pageCount: 1,
                pages: [{ pageNumber: 1, text: "Text" }],
                originalDate: null,
              }
            : { status: "failed" as const, reason: "corrupt" as const },
        ),
    },
    store: { saveExtracted: () => Promise.resolve(), markFailed: () => Promise.resolve() },
    index: {
      readPages: () => Promise.resolve([{ pageNumber: 1, text: "Text" }]),
      saveChunks(id) {
        indexed.push(id);
        return Promise.resolve();
      },
    },
  };
  return { ctx, indexed };
}

describe("processAndIndexSource", () => {
  it("indexes a source that became ready", async () => {
    const { ctx, indexed } = context(true);

    expect(await processAndIndexSource(SOURCE_ID, ctx)).toEqual({ status: "ready" });
    expect(indexed).toEqual([SOURCE_ID]);
  });

  it("does not index a source that failed", async () => {
    const { ctx, indexed } = context(false);

    expect(await processAndIndexSource(SOURCE_ID, ctx)).toEqual({
      status: "failed",
      reason: "corrupt",
    });
    expect(indexed).toEqual([]);
  });
});
