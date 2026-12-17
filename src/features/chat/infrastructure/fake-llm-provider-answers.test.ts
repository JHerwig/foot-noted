import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createFakeLlmProvider } from "./fake-llm-provider";

const answerSchema = z.object({
  answers: z.array(
    z.object({
      text: z.string(),
      citations: z.array(z.object({ sourceId: z.string(), page: z.number(), quote: z.string() })),
    }),
  ),
});

const ask = (prompt: string) =>
  createFakeLlmProvider({ delayMs: 0 }).generate({
    system: "",
    prompt,
    schema: answerSchema,
    maxOutputTokens: 10,
  });

describe("createFakeLlmProvider answering", () => {
  it("quotes the first sentence of the first passage", async () => {
    const result = await ask(
      '<passage source="s1" name="Miet &amp; Vertrag" page="4">\nDie Frist beträgt drei Monate. Weitere Sätze folgen.\n</passage>\n\nFrage: x',
    );

    expect(result).toMatchObject({
      status: "ok",
      value: {
        answers: [
          {
            text: "Laut Miet & Vertrag, Seite 4: Die Frist beträgt drei Monate.",
            citations: [{ sourceId: "s1", page: 4, quote: "Die Frist beträgt drei Monate." }],
          },
        ],
      },
    });
  });

  it("gives no answer without a passage or with a sentence too short to quote", async () => {
    expect(await ask("Frage: ohne Textstellen")).toMatchObject({ value: { answers: [] } });
    expect(
      await ask('<passage source="s" name="n" page="1">\nKurz.\n</passage>\n\nFrage: x'),
    ).toMatchObject({ value: { answers: [] } });
  });
});
