import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createFakeLlmProvider } from "./fake-llm-provider";

const schema = z.object({
  answers: z.array(
    z.object({
      text: z.string(),
      citations: z.array(z.object({ sourceId: z.string(), page: z.number(), quote: z.string() })),
    }),
  ),
});

const passages = [
  '<passage source="a" name="Alt" page="1">\nDie Frist beträgt drei Monate.\n</passage>',
  '<passage source="a" name="Alt" page="2">\nZweite Stelle derselben Quelle.\n</passage>',
  '<passage source="b" name="Neu" page="5">\nDie Frist beträgt sechs Monate.\n</passage>',
].join("\n");

const ask = (question: string) =>
  createFakeLlmProvider({ delayMs: 0 }).generate({
    system: "",
    prompt: `${passages}\n\nFrage: ${question}`,
    schema,
    maxOutputTokens: 10,
  });

describe("createFakeLlmProvider with sources that disagree", () => {
  it("answers once per source when the question asks for a contradiction", async () => {
    const result = await ask("Gibt es einen Widerspruch bei der Frist?");

    expect(result).toMatchObject({ status: "ok" });
    if (result.status !== "ok") return;
    expect(result.value.answers.map((answer) => answer.citations[0]?.sourceId)).toEqual(["a", "b"]);
  });

  it("answers once otherwise", async () => {
    const result = await ask("Wie lang ist die Frist?");

    expect(result).toMatchObject({
      status: "ok",
      value: { answers: [{ citations: [{ sourceId: "a" }] }] },
    });
  });

  it("skips a passage without a sentence worth quoting", async () => {
    const result = await createFakeLlmProvider({ delayMs: 0 }).generate({
      system: "",
      prompt: `<passage source="a" name="A" page="1">\nKurz.\n</passage>\n\nFrage: Widerspruch?`,
      schema,
      maxOutputTokens: 10,
    });

    expect(result).toMatchObject({ value: { answers: [] } });
  });
});
