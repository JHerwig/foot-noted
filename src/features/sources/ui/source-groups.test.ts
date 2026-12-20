import { describe, expect, it } from "vitest";
import type { SourceSummary } from "../application/list-sources";
import type { SourceStatus } from "../application/upload-source";
import { groupSources, viewableSources } from "./source-groups";

function source(id: string, status: SourceStatus, unreadablePages?: number[]): SourceSummary {
  return {
    id,
    name: id,
    status,
    pageCount: null,
    failureReason: null,
    originalDate: null,
    originalDateOrigin: null,
    unreadablePages,
  };
}

const ids = (sources: SourceSummary[]) => sources.map((s) => s.id);

describe("groupSources", () => {
  it("puts every source except failed ones into ready, in order", () => {
    const groups = groupSources([
      source("a", "ready"),
      source("b", "uploading"),
      source("c", "processing"),
      source("d", "ready", [2]),
      source("e", "failed"),
    ]);
    expect(ids(groups.ready)).toEqual(["a", "b", "c", "d"]);
    expect(ids(groups.failed)).toEqual(["e"]);
  });

  it("returns two empty groups without sources", () => {
    expect(groupSources([])).toEqual({ ready: [], failed: [] });
  });
});

describe("viewableSources", () => {
  it("hides failed sources and keeps the rest in order", () => {
    const list = [source("a", "failed"), source("b", "ready", [1]), source("c", "processing")];
    expect(ids(viewableSources(list))).toEqual(["b", "c"]);
  });

  it("returns nothing when only failed sources exist", () => {
    expect(viewableSources([source("a", "failed")])).toEqual([]);
  });
});
