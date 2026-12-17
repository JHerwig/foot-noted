import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createFakeLlmProvider } from "./fake-llm-provider";

const rewriteSchema = z.object({ understood: z.string(), terms: z.array(z.string()) });

describe("createFakeLlmProvider", () => {
  it("answers a search rewrite with the words of the question", async () => {
    const result = await createFakeLlmProvider({ delayMs: 0 }).generate({
      system: "",
      prompt: "Wie lang ist die Kündigungsfrist?",
      schema: rewriteSchema,
      maxOutputTokens: 10,
    });

    expect(result).toMatchObject({
      status: "ok",
      value: {
        understood: "Wie lang ist die Kündigungsfrist?",
        terms: ["Wie", "lang", "ist", "die", "Kündigungsfrist"],
      },
    });
  });

  it("reports a request whose shape it does not know as invalid output", async () => {
    const result = await createFakeLlmProvider({ delayMs: 0 }).generate({
      system: "",
      prompt: "x",
      schema: z.object({ something: z.number() }),
      maxOutputTokens: 10,
    });

    expect(result).toEqual({ status: "invalid-output" });
  });

  it("waits for the configured delay", async () => {
    const startedAt = Date.now();

    await createFakeLlmProvider({ delayMs: 60 }).generate({
      system: "",
      prompt: "Frage",
      schema: rewriteSchema,
      maxOutputTokens: 10,
    });

    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(50);
  });
});
