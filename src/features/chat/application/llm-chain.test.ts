import { describe, expect, it } from "vitest";
import { z } from "zod";
import { providersInOrder } from "./llm-chain";
import type { LlmProvider, LlmResult } from "./llm-provider";

const request = { system: "s", prompt: "p", schema: z.object({}), maxOutputTokens: 1 };
const OK: LlmResult<unknown> = {
  status: "ok",
  value: {},
  usage: { inputTokens: 0, outputTokens: 0 },
};

function chain(results: Record<string, LlmResult<unknown>>) {
  const log: string[] = [];
  const entries = Object.entries(results).map(([name, result]) => ({
    name,
    provider: {
      async generate<T>() {
        log.push(name);
        return result as LlmResult<T>;
      },
    } satisfies LlmProvider,
  }));
  return { provider: providersInOrder(entries), log };
}

describe("providersInOrder", () => {
  it("is nothing for an empty list", () => {
    expect(providersInOrder([])).toBeNull();
  });

  it("asks only the first one when it works", async () => {
    const { provider, log } = chain({ first: OK, second: OK });

    expect(await provider?.generate(request)).toEqual(OK);
    expect(log).toEqual(["first"]);
  });

  it.each(["rate-limited", "timeout", "unavailable", "not-configured"] as const)(
    "moves on to the next one when the first is %s",
    async (status) => {
      const { provider, log } = chain({ first: { status }, second: OK });

      expect(await provider?.generate(request)).toEqual(OK);
      expect(log).toEqual(["first", "second"]);
    },
  );

  it("goes through the whole list in order", async () => {
    const { provider, log } = chain({
      a: { status: "unavailable" },
      b: { status: "rate-limited" },
      c: OK,
    });

    await provider?.generate(request);

    expect(log).toEqual(["a", "b", "c"]);
  });

  it("reports the failure of the last one when all of them fail", async () => {
    const { provider } = chain({ a: { status: "timeout" }, b: { status: "rate-limited" } });

    expect(await provider?.generate(request)).toEqual({ status: "rate-limited" });
  });

  it.each(["invalid-key", "no-credit", "invalid-output"] as const)(
    "does not move on when the first is %s, the user decides",
    async (status) => {
      const { provider, log } = chain({ first: { status }, second: OK });

      expect(await provider?.generate(request)).toEqual({ status });
      expect(log).toEqual(["first"]);
    },
  );
});
