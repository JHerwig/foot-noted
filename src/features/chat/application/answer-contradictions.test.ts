import { describe, expect, it } from "vitest";
import { createFakeLlm } from "@/test-support/fake-llm";
import { answerQuestion } from "./answer-question";
import type { NotebookSource, SourceHit } from "./search-notebook";

const NOTEBOOK_ID = "44444444-4444-4444-8444-444444444444";
const OLD: NotebookSource = { id: "old", name: "Alter Vertrag", status: "ready" };
const NEW: NotebookSource = { id: "new", name: "Neuer Vertrag", status: "ready" };
const OLD_TEXT = "Die Kündigungsfrist beträgt drei Monate zum Monatsende.";
const NEW_TEXT = "Die Kündigungsfrist beträgt sechs Monate zum Quartalsende.";

const hit = (text: string): SourceHit => ({ pageNumber: 1, chunkIndex: 0, text, rank: 1 });

function run(answers: unknown) {
  const fake = createFakeLlm([{ understood: "Frist", terms: ["Frist"] }, answers]);
  const deps = {
    llm: fake.provider,
    sources: { list: () => Promise.resolve([OLD, NEW]) },
    searcher: {
      search: (sourceId: string) =>
        Promise.resolve([hit(sourceId === "old" ? OLD_TEXT : NEW_TEXT)]),
    },
    pages: { read: () => Promise.resolve([]) },
  };
  return {
    result: answerQuestion({ notebookId: NOTEBOOK_ID, question: "Wie lang ist die Frist?" }, deps),
    fake,
  };
}

const cite = (sourceId: string, quote: string) => ({ sourceId, page: 1, quote });

describe("answerQuestion with sources that contradict each other", () => {
  it("returns both answers, each with its own citations, in the order of the model", async () => {
    const { result } = run({
      answers: [
        { text: "Drei Monate.", citations: [cite("old", OLD_TEXT)] },
        { text: "Sechs Monate.", citations: [cite("new", NEW_TEXT)] },
      ],
    });

    expect(await result).toMatchObject({
      status: "answered",
      answers: [
        { text: "Drei Monate.", citations: [{ sourceName: "Alter Vertrag" }] },
        { text: "Sechs Monate.", citations: [{ sourceName: "Neuer Vertrag" }] },
      ],
    });
  });

  it("drops a deviating answer whose citation is not confirmed and keeps the first", async () => {
    const { result } = run({
      answers: [
        { text: "Drei Monate.", citations: [cite("old", OLD_TEXT)] },
        {
          text: "Sechs Monate.",
          citations: [cite("new", "Die Kündigungsfrist beträgt zwölf Monate")],
        },
      ],
    });

    const outcome = await result;

    expect(outcome).toMatchObject({ status: "answered" });
    expect(outcome.status === "answered" && outcome.answers).toHaveLength(1);
  });

  it("shows the deviating answer alone when only its citation is confirmed", async () => {
    const { result } = run({
      answers: [
        { text: "Drei Monate.", citations: [] },
        { text: "Sechs Monate.", citations: [cite("new", NEW_TEXT)] },
      ],
    });

    expect(await result).toMatchObject({
      status: "answered",
      answers: [{ text: "Sechs Monate." }],
    });
  });

  it("asks the model not to merge, rank or count", async () => {
    const { result, fake } = run({ answers: [] });
    await result;

    const system = fake.requests[1]?.system ?? "";
    expect(system).toContain("Widersprechen sich");
    expect(system).toContain("zähle keine Mehrheiten");
  });
});
