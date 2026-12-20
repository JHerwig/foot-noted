import { describe, expect, it } from "vitest";
import { createFakeLlm, type FakeReply } from "@/test-support/fake-llm";
import {
  HITS_PER_SOURCE,
  MAX_QUESTION_LENGTH,
  searchNotebook,
  type NotebookSource,
  type SourceHit,
} from "./search-notebook";

const NOTEBOOK_ID = "44444444-4444-4444-8444-444444444444";
const hit = (pageNumber: number): SourceHit => ({ pageNumber, chunkIndex: 0, text: "t", rank: 1 });

const READY: NotebookSource = { id: "s1", name: "Mietvertrag", status: "ready" };
const OTHER: NotebookSource = { id: "s2", name: "Hausordnung", status: "ready" };

function setup(options: {
  sources?: NotebookSource[] | Error;
  hits?: Record<string, SourceHit[] | Error>;
  llm?: FakeReply[];
}) {
  const fake = createFakeLlm(
    options.llm ?? [{ understood: "Kündigungsfrist", terms: ["Kündigung", "notice period"] }],
  );
  const searched: { sourceId: string; query: string; limit: number }[] = [];
  const deps = {
    llm: fake.provider,
    sources: {
      list: () =>
        options.sources instanceof Error
          ? Promise.reject(options.sources)
          : Promise.resolve(options.sources ?? [READY, OTHER]),
    },
    searcher: {
      search(sourceId: string, query: string, limit: number) {
        searched.push({ sourceId, query, limit });
        const result = options.hits?.[sourceId] ?? [];
        return result instanceof Error ? Promise.reject(result) : Promise.resolve(result);
      },
    },
  };
  return { deps, searched, llm: fake };
}

const ask = (question: string, deps: ReturnType<typeof setup>["deps"]) =>
  searchNotebook({ notebookId: NOTEBOOK_ID, question }, deps);

describe("searchNotebook", () => {
  it("searches every source with the terms of the rewriting and reports each one", async () => {
    const { deps, searched } = setup({ hits: { s1: [hit(3)], s2: [] } });

    const result = await ask("Wie lang ist die Frist?", deps);

    expect(result).toEqual({
      status: "ok",
      understood: "Kündigungsfrist",
      rewritten: true,
      sources: [
        { sourceId: "s1", sourceName: "Mietvertrag", status: "found", hits: [hit(3)] },
        { sourceId: "s2", sourceName: "Hausordnung", status: "no-match" },
      ],
    });
    expect(searched).toEqual([
      { sourceId: "s1", query: 'Kündigung or "notice period"', limit: HITS_PER_SOURCE },
      { sourceId: "s2", query: 'Kündigung or "notice period"', limit: HITS_PER_SOURCE },
    ]);
  });

  it("searches with the words of the question when the rewriting fails, and says so", async () => {
    for (const fail of ["timeout", "rate-limited", "unavailable", "invalid-output"] as const) {
      const { deps, searched } = setup({ llm: [{ fail }] });

      const result = await ask("Wie lang ist die Frist?", deps);

      expect(result).toMatchObject({
        status: "ok",
        understood: "Wie lang ist die Frist?",
        rewritten: false,
      });
      expect(searched[0]?.query).toBe("Wie or lang or ist or die or Frist");
    }
  });

  it("falls back to the question when the model only returns unusable terms", async () => {
    const { deps, searched } = setup({ llm: [{ understood: "x", terms: ['"', "()"] }] });

    await ask("Kündigungsfrist?", deps);

    expect(searched[0]?.query).toBe("Kündigungsfrist");
  });

  it("does not search sources that are not ready and names why", async () => {
    const { deps, searched } = setup({
      sources: [
        { id: "a", name: "Läuft", status: "processing" },
        { id: "b", name: "Hochgeladen", status: "uploading" },
      ],
    });

    const result = await ask("Frage", deps);

    expect(searched).toEqual([]);
    expect(result).toMatchObject({
      sources: [
        { sourceId: "a", status: "not-ready", reason: "processing" },
        { sourceId: "b", status: "not-ready", reason: "processing" },
      ],
    });
  });

  it("leaves a failed source out: it is not searched and not listed", async () => {
    const { deps, searched } = setup({
      sources: [
        { id: "a", name: "Fertig", status: "ready" },
        { id: "b", name: "Kaputt", status: "failed" },
      ],
      hits: { a: [hit(1)] },
    });

    const result = await ask("Frage", deps);

    expect(searched.map((call) => call.sourceId)).toEqual(["a"]);
    expect(result).toMatchObject({ status: "ok", sources: [{ sourceId: "a", status: "found" }] });
    expect(result).not.toMatchObject({ sources: expect.arrayContaining([{ sourceId: "b" }]) });
  });

  it("treats a notebook with only failed sources like one without sources", async () => {
    const { deps, searched } = setup({
      sources: [
        { id: "a", name: "Kaputt", status: "failed" },
        { id: "b", name: "Auch kaputt", status: "failed" },
      ],
    });

    expect(await ask("Frage", deps)).toEqual({ status: "no-sources" });
    expect(searched).toEqual([]);
  });

  it("lets one failing source fail alone", async () => {
    const { deps } = setup({ hits: { s1: new Error("timeout"), s2: [hit(1)] } });

    const result = await ask("Frage", deps);

    expect(result).toMatchObject({
      sources: [
        { sourceId: "s1", status: "failed" },
        { sourceId: "s2", status: "found" },
      ],
    });
  });

  it("reports a notebook without sources before asking the model", async () => {
    const { deps, llm } = setup({ sources: [] });

    expect(await ask("Frage", deps)).toEqual({ status: "no-sources" });
    expect(llm.requests).toEqual([]);
  });

  it("reports that no provider is set up", async () => {
    const { deps } = setup({ llm: [{ fail: "not-configured" }] });

    expect(await ask("Frage", deps)).toEqual({ status: "not-configured" });
  });

  it("rejects an empty or too long question and a question without usable words", async () => {
    const { deps, llm } = setup({});

    expect(await ask("   ", deps)).toEqual({ status: "invalid-question" });
    expect(await ask("x".repeat(MAX_QUESTION_LENGTH + 1), deps)).toEqual({
      status: "invalid-question",
    });
    const noWords = setup({ llm: [{ fail: "timeout" }] });
    expect(await ask("?!", noWords.deps)).toEqual({ status: "invalid-question" });
    expect(llm.requests).toEqual([]);
  });

  it("treats an id that is not a UUID as a notebook without sources", async () => {
    const { deps } = setup({});

    expect(await searchNotebook({ notebookId: "nope", question: "Frage" }, deps)).toEqual({
      status: "no-sources",
    });
  });

  it("reports an unreachable database", async () => {
    const { deps } = setup({ sources: new Error("db") });

    expect(await ask("Frage", deps)).toEqual({ status: "unavailable" });
  });

  it("sends the question to the model as given, trimmed", async () => {
    const { deps, llm } = setup({});

    await ask("  Frage?  ", deps);

    expect(llm.requests[0]?.prompt).toBe("Frage?");
  });
});
