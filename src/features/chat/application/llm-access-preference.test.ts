import { describe, expect, it } from "vitest";
import { z } from "zod";
import { providerFor, type LlmFactories } from "./llm-access";
import type { LlmProvider, LlmResult } from "./llm-provider";

const request = { system: "s", prompt: "p", schema: z.object({}), maxOutputTokens: 1 };
const OK: LlmResult<unknown> = {
  status: "ok",
  value: {},
  usage: { inputTokens: 0, outputTokens: 0 },
};

function setUp() {
  const log: string[] = [];
  const named = (label: string): LlmProvider => ({
    async generate<T>() {
      log.push(label);
      return OK as LlmResult<T>;
    },
  });
  const factories: LlmFactories = {
    personal: () => named("personal"),
    operator: () => named("operator"),
  };
  return { log, factories };
}

describe("providerFor with a chosen agent", () => {
  it("asks only the free tier when the user chose it, even with a key of their own", async () => {
    const { log, factories } = setUp();

    await providerFor(
      { personalKey: "k", operatorAllowed: true, preferred: "free-tier" },
      factories,
    )?.generate(request);

    expect(log).toEqual(["operator"]);
  });

  it("asks Claude when the user chose it", async () => {
    const { log, factories } = setUp();

    await providerFor(
      { personalKey: "k", operatorAllowed: true, preferred: "claude" },
      factories,
    )?.generate(request);

    expect(log).toEqual(["personal"]);
  });

  it("falls back to what the user may use when the chosen agent is not available", async () => {
    const { log, factories } = setUp();

    await providerFor(
      { personalKey: null, operatorAllowed: true, preferred: "claude" },
      factories,
    )?.generate(request);

    expect(log).toEqual(["operator"]);
  });

  it("gives nothing for the free tier without the approval", () => {
    const { factories } = setUp();

    expect(
      providerFor({ personalKey: null, operatorAllowed: false, preferred: "free-tier" }, factories),
    ).toBeNull();
  });
});
