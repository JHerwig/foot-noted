import { describe, expect, it } from "vitest";
import type { Answer } from "../application/answer-question";
import type { SourceSearchResult } from "../application/search-notebook";
import { groupResult, type SearchedResult } from "./result-groups";

const hit = { pageNumber: 1, chunkIndex: 0, text: "Text", rank: 1 };

const found = (id: string): SourceSearchResult => ({
  sourceId: id,
  sourceName: id,
  status: "found",
  hits: [hit],
});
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

const answerFrom = (...sourceIds: string[]): Answer => ({
  text: `Antwort aus ${sourceIds.join(", ")}`,
  citations: sourceIds.map((sourceId) => ({
    sourceId,
    sourceName: sourceId,
    pageNumber: 1,
    quote: "Text",
  })),
});

const searched = (sources: SourceSearchResult[]) => ({
  understood: "Frage",
  rewritten: true,
  sources,
});

const answered = (sources: SourceSearchResult[], answers: Answer[]): SearchedResult => ({
  status: "answered",
  answers,
  ...searched(sources),
});

const ids = (sources: SourceSearchResult[]) => sources.map((source) => source.sourceId);

describe("groupResult", () => {
  it("shows a single answer as successful and leaves out the sources it cites", () => {
    const groups = groupResult(answered([found("a"), found("b")], [answerFrom("a")]));

    expect(groups.successful).toEqual([answerFrom("a")]);
    expect(groups.contradicting).toEqual([]);
    expect(ids(groups.uncertain)).toEqual(["b"]);
  });

  it("shows several answers as contradicting and none as successful", () => {
    const answers = [answerFrom("a"), answerFrom("b")];

    const groups = groupResult(answered([found("a"), found("b")], answers));

    expect(groups.contradicting).toEqual(answers);
    expect(groups.successful).toEqual([]);
    expect(groups.uncertain).toEqual([]);
  });

  it("treats a source cited only by a deviating answer as cited", () => {
    const groups = groupResult(
      answered([found("a"), found("b"), found("c")], [answerFrom("a"), answerFrom("b")]),
    );

    expect(ids(groups.uncertain)).toEqual(["c"]);
  });

  it("keeps every source with a passage as uncertain when no answer was confirmed", () => {
    const groups = groupResult({
      status: "no-answer",
      reason: "unconfirmed",
      ...searched([found("a"), noMatch("b"), found("c")]),
    });

    expect(groups.successful).toEqual([]);
    expect(ids(groups.uncertain)).toEqual(["a", "c"]);
  });

  it("lists the sources that were not searched as errors, in order", () => {
    const groups = groupResult(
      answered([processing("a"), found("b"), failed("c")], [answerFrom("b")]),
    );

    expect(ids(groups.errors)).toEqual(["a", "c"]);
  });

  it("leaves out the sources without a matching passage", () => {
    const groups = groupResult({
      status: "no-answer",
      reason: "no-passage",
      ...searched([noMatch("a"), noMatch("b")]),
    });

    expect(groups).toEqual({ successful: [], contradicting: [], uncertain: [], errors: [] });
  });

  it("shows no hits when the provider failed, only the sources that were not searched", () => {
    const groups = groupResult({
      status: "provider-error",
      reason: "timeout",
      ...searched([found("a"), failed("b")]),
    });

    expect(groups.uncertain).toEqual([]);
    expect(ids(groups.errors)).toEqual(["b"]);
  });
});
