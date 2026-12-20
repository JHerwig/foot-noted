import { describe, expect, it } from "vitest";
import type { SourceSearchResult } from "../application/search-notebook";
import { groupSearchResults, hasSearchGroups, type Contradiction } from "./search-groups";

const hit = { pageNumber: 1, chunkIndex: 0, text: "Text", rank: 1 };

function found(id: string): SourceSearchResult {
  return { sourceId: id, sourceName: id, status: "found", hits: [hit] };
}

const noMatch = (id: string): SourceSearchResult => ({
  sourceId: id,
  sourceName: id,
  status: "no-match",
});

const processing = (id: string): SourceSearchResult => ({
  sourceId: id,
  sourceName: id,
  status: "not-ready",
  reason: "processing",
});

const failed = (id: string): SourceSearchResult => ({
  sourceId: id,
  sourceName: id,
  status: "failed",
});

const ids = (sources: SourceSearchResult[]) => sources.map((source) => source.sourceId);

describe("groupSearchResults", () => {
  it("puts sources with hits into hits and the ones that were not searched into errors, in order", () => {
    const groups = groupSearchResults([
      found("a"),
      processing("b"),
      found("c"),
      failed("d"),
      processing("e"),
    ]);

    expect(ids(groups.hits)).toEqual(["a", "c"]);
    expect(ids(groups.errors)).toEqual(["b", "d", "e"]);
  });

  it("leaves out the sources without a matching passage", () => {
    const groups = groupSearchResults([noMatch("a"), found("b"), noMatch("c")]);

    expect(ids(groups.hits)).toEqual(["b"]);
    expect(groups.errors).toEqual([]);
  });

  it("has no contradictions as long as none are passed in", () => {
    expect(groupSearchResults([found("a")]).contradictions).toEqual([]);
  });

  it("passes contradictions through, so the section shows up once there are some", () => {
    const contradiction: Contradiction = {
      id: "k1",
      statement: "Die Kündigungsfrist weicht ab.",
      sourceNames: ["Mietvertrag.pdf", "Nachtrag.pdf"],
    };

    const groups = groupSearchResults([found("a")], [contradiction]);

    expect(groups.contradictions).toEqual([contradiction]);
    expect(hasSearchGroups(groupSearchResults([], [contradiction]))).toBe(true);
  });
});

describe("hasSearchGroups", () => {
  it("is false when every source has no matching passage", () => {
    expect(hasSearchGroups(groupSearchResults([noMatch("a"), noMatch("b")]))).toBe(false);
  });

  it("is false without sources", () => {
    expect(hasSearchGroups(groupSearchResults([]))).toBe(false);
  });

  it("is true with a hit or with an error", () => {
    expect(hasSearchGroups(groupSearchResults([found("a")]))).toBe(true);
    expect(hasSearchGroups(groupSearchResults([failed("a")]))).toBe(true);
  });
});
