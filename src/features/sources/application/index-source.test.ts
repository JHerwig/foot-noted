import { describe, expect, it } from "vitest";
import type { Chunk } from "../domain/chunking";
import type { SearchLanguage } from "../domain/language";
import { indexSource, type IndexStore } from "./index-source";
import type { ExtractedPage } from "./process-source";

const SOURCE_ID = "33333333-3333-4333-8333-333333333333";
const GERMAN =
  "Der Vertrag wird von der Gemeinde mit dem Eigentümer geschlossen und ist nicht übertragbar, wenn die Frist abläuft.";

function setup(pages: ExtractedPage[], failWith?: "read" | "save") {
  const saved: { language: SearchLanguage; chunks: Chunk[] }[] = [];
  const index: IndexStore = {
    readPages: () =>
      failWith === "read" ? Promise.reject(new Error("db")) : Promise.resolve(pages),
    saveChunks(_id, language, chunks) {
      if (failWith === "save") return Promise.reject(new Error("db"));
      saved.push({ language, chunks });
      return Promise.resolve();
    },
  };
  return { index, saved };
}

describe("indexSource", () => {
  it("stores the chunks with the detected language", async () => {
    const { index, saved } = setup([
      { pageNumber: 1, text: GERMAN },
      { pageNumber: 2, text: "" },
      { pageNumber: 3, text: GERMAN },
    ]);

    expect(await indexSource(SOURCE_ID, { index })).toEqual({
      status: "indexed",
      language: "german",
      chunkCount: 2,
    });
    expect(saved[0]?.chunks.map((chunk) => chunk.pageNumber)).toEqual([1, 3]);
  });

  it("stores an empty list when there is no text", async () => {
    const { index, saved } = setup([{ pageNumber: 1, text: "" }]);

    expect(await indexSource(SOURCE_ID, { index })).toEqual({
      status: "indexed",
      language: "simple",
      chunkCount: 0,
    });
    expect(saved).toHaveLength(1);
  });

  it("reports a failure instead of throwing", async () => {
    for (const failWith of ["read", "save"] as const) {
      const { index } = setup([{ pageNumber: 1, text: "x" }], failWith);

      expect(await indexSource(SOURCE_ID, { index })).toEqual({ status: "failed" });
    }
  });

  it("does not look up an id that is not a UUID", async () => {
    const { index, saved } = setup([]);

    expect(await indexSource("nope", { index })).toEqual({ status: "failed" });
    expect(saved).toEqual([]);
  });
});
