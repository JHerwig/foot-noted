import { describe, expect, it } from "vitest";
import { createFakeLlm, type FakeReply } from "@/test-support/fake-llm";
import { answerQuestion } from "./answer-question";

const NOTEBOOK_ID = "44444444-4444-4444-8444-444444444444";
const TEXT = "Die Kündigungsfrist beträgt drei Monate zum Monatsende.";

function run(rewrite: FakeReply, question: string, history = []) {
  const fake = createFakeLlm([rewrite, { answers: [] }]);
  const deps = {
    llm: fake.provider,
    sources: {
      list: () => Promise.resolve([{ id: "s", name: "Vertrag", status: "ready" as const }]),
    },
    searcher: {
      search: () => Promise.resolve([{ pageNumber: 1, chunkIndex: 0, text: TEXT, rank: 1 }]),
    },
    pages: { read: () => Promise.resolve([]) },
  };
  return answerQuestion({ notebookId: NOTEBOOK_ID, question, history }, deps).then(() => fake);
}

describe("the question in the answer prompt", () => {
  it("is the question as it was understood, so a follow-up stands on its own", async () => {
    const fake = await run(
      { understood: "Kündigungsfrist für Untermieter", terms: ["Kündigungsfrist"] },
      "Und für Untermieter?",
    );

    expect(fake.requests[1]?.prompt.endsWith("Frage: Kündigungsfrist für Untermieter")).toBe(true);
  });

  it("is the question as asked when the rewriting did not work", async () => {
    const fake = await run({ fail: "timeout" }, "  Wie lang ist die Kündigungsfrist?  ");

    expect(fake.requests[1]?.prompt.endsWith("Frage: Wie lang ist die Kündigungsfrist?")).toBe(
      true,
    );
  });
});
