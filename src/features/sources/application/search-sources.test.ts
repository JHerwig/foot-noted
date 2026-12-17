import { describe, expect, it } from "vitest";
import {
  DEFAULT_SEARCH_LIMIT,
  searchSources,
  type ChunkSearch,
  type SearchHit,
} from "./search-sources";

const NOTEBOOK_ID = "44444444-4444-4444-8444-444444444444";
const hit: SearchHit = {
  sourceId: "33333333-3333-4333-8333-333333333333",
  sourceName: "Skript",
  pageNumber: 2,
  chunkIndex: 0,
  text: "Treffer",
  rank: 0.5,
};

function chunks(result: SearchHit[] | Error) {
  const calls: { notebookId: string; query: string; limit: number }[] = [];
  const search: ChunkSearch = {
    search(notebookId, query, limit) {
      calls.push({ notebookId, query, limit });
      return result instanceof Error ? Promise.reject(result) : Promise.resolve(result);
    },
  };
  return { chunks: search, calls };
}

describe("searchSources", () => {
  it("returns the hits for the trimmed query", async () => {
    const deps = chunks([hit]);

    expect(await searchSources({ notebookId: NOTEBOOK_ID, query: "  Frist " }, deps)).toEqual({
      status: "ok",
      hits: [hit],
    });
    expect(deps.calls).toEqual([
      { notebookId: NOTEBOOK_ID, query: "Frist", limit: DEFAULT_SEARCH_LIMIT },
    ]);
  });

  it("passes on a limit", async () => {
    const deps = chunks([]);

    await searchSources({ notebookId: NOTEBOOK_ID, query: "x", limit: 3 }, deps);

    expect(deps.calls[0]?.limit).toBe(3);
  });

  it("finds nothing for a blank query or an id that is not a UUID, without asking the database", async () => {
    const deps = chunks([hit]);

    expect(await searchSources({ notebookId: NOTEBOOK_ID, query: "   " }, deps)).toEqual({
      status: "ok",
      hits: [],
    });
    expect(await searchSources({ notebookId: "nope", query: "x" }, deps)).toEqual({
      status: "ok",
      hits: [],
    });
    expect(deps.calls).toEqual([]);
  });

  it("reports an unreachable database", async () => {
    const deps = chunks(new Error("db"));

    expect(await searchSources({ notebookId: NOTEBOOK_ID, query: "x" }, deps)).toEqual({
      status: "unavailable",
    });
  });
});
