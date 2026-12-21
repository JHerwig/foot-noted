import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createFakeLlmProvider } from "./fake-llm-provider";

const schema = z.object({ understood: z.string(), terms: z.array(z.string()) });

const ask = (prompt: string) =>
  createFakeLlmProvider({ delayMs: 0 }).generate({
    system: "",
    prompt,
    schema,
    maxOutputTokens: 10,
  });

describe("createFakeLlmProvider failures on request", () => {
  it("always times out for a question that asks for it", async () => {
    expect(await ask("Frage [Timeout]")).toEqual({ status: "timeout" });
    expect(await ask("Frage [Timeout]")).toEqual({ status: "timeout" });
  });

  it("is rate limited only the first time it sees the same prompt", async () => {
    const prompt = "Eine Frage [Einmal-Limit] nur hier";

    expect(await ask(prompt)).toEqual({ status: "rate-limited" });
    expect(await ask(prompt)).toMatchObject({ status: "ok" });
    expect(await ask("Eine andere Frage [Einmal-Limit]")).toEqual({ status: "rate-limited" });
  });
});

describe("createFakeLlmProvider without credit", () => {
  const askWith = (options: { skipOwnKey?: boolean }, prompt: string) =>
    createFakeLlmProvider({ delayMs: 0, ...options }).generate({
      system: "",
      prompt,
      schema,
      maxOutputTokens: 10,
    });

  it("reports no credit for a question that asks for it, like an own key without balance", async () => {
    expect(await askWith({}, "Frage [Kein-Guthaben]")).toEqual({ status: "no-credit" });
  });

  it("answers once the own key is left out, like the next access of the order", async () => {
    expect(await askWith({ skipOwnKey: true }, "Frage [Kein-Guthaben]")).toMatchObject({
      status: "ok",
    });
  });
});
