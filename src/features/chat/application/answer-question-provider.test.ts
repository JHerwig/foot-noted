import { describe, expect, it } from "vitest";
import { answerQuestion } from "./answer-question";
import type { LlmProvider, LlmRequest, LlmResult } from "./llm-provider";
import { storedResultSchema } from "./history";

const QUOTE = "Die Kündigungsfrist beträgt drei Monate";
const PAGE = `${QUOTE} zum Monatsende.`;
const USAGE = { inputTokens: 0, outputTokens: 0 };

// Rewrites the question first, then answers; both calls are marked with the access.
function llmOf(provider: string, answers: unknown): LlmProvider {
  return {
    async generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>> {
      const reply = request.schema.safeParse({ understood: "Frist", terms: ["Frist"] });
      const parsed = reply.success ? reply : request.schema.safeParse(answers);
      return parsed.success
        ? { status: "ok", value: parsed.data, usage: USAGE, provider }
        : { status: "invalid-output" };
    },
  };
}

const deps = (llm: LlmProvider) => ({
  llm,
  sources: {
    list: () => Promise.resolve([{ id: "rent", name: "Mietvertrag", status: "ready" as const }]),
  },
  searcher: {
    search: () => Promise.resolve([{ pageNumber: 1, chunkIndex: 0, text: PAGE, rank: 1 }]),
  },
  pages: { read: () => Promise.resolve([{ sourceId: "rent", pageNumber: 1, text: PAGE }]) },
});

const ask = (llm: LlmProvider) =>
  answerQuestion(
    { notebookId: "44444444-4444-4444-8444-444444444444", question: "Frist?" },
    deps(llm),
  );

const confirmed = {
  answers: [{ text: "Drei Monate.", citations: [{ sourceId: "rent", page: 1, quote: QUOTE }] }],
};
const unconfirmed = {
  answers: [{ text: "Egal.", citations: [{ sourceId: "rent", page: 1, quote: "Erfunden" }] }],
};

describe("answerQuestion provider", () => {
  it("names the access that answered", async () => {
    expect(await ask(llmOf("groq", confirmed))).toMatchObject({
      status: "answered",
      provider: "groq",
    });
  });

  it("names it for an answer that could not be confirmed", async () => {
    expect(await ask(llmOf("cloudflare", unconfirmed))).toMatchObject({
      status: "no-answer",
      reason: "unconfirmed",
      provider: "cloudflare",
    });
  });

  it("names none when no model was asked", async () => {
    const result = await answerQuestion(
      { notebookId: "44444444-4444-4444-8444-444444444444", question: "Frist?" },
      { ...deps(llmOf("groq", confirmed)), searcher: { search: () => Promise.resolve([]) } },
    );

    expect(result).not.toHaveProperty("provider");
  });
});

describe("storedResultSchema provider", () => {
  const base = { understood: "x", rewritten: true, sources: [] };

  it("keeps the provider of an answer and of an empty result", () => {
    const answered = { status: "answered", answers: [], provider: "groq", ...base };
    const empty = { status: "no-answer", reason: "unconfirmed", provider: "own", ...base };

    expect(storedResultSchema.parse(answered)).toEqual(answered);
    expect(storedResultSchema.parse(empty)).toEqual(empty);
  });

  it("accepts a result stored before the provider was kept", () => {
    const old = { status: "answered", answers: [], ...base };

    expect(storedResultSchema.parse(old)).not.toHaveProperty("provider");
  });

  it("has no provider on an error", () => {
    const error = { status: "provider-error", reason: "no-credit", provider: "own", ...base };

    expect(storedResultSchema.parse(error)).not.toHaveProperty("provider");
  });
});
