import { describe, expect, it } from "vitest";
import { z } from "zod";
import { withFallback } from "./llm-fallback";
import type { LlmProvider, LlmResult } from "./llm-provider";

const request = {
  system: "s",
  prompt: "p",
  schema: z.object({ a: z.string() }),
  maxOutputTokens: 10,
};

const OK: LlmResult<{ a: string }> = {
  status: "ok",
  value: { a: "x" },
  usage: { inputTokens: 1, outputTokens: 1 },
};

function provider(result: LlmResult<unknown>) {
  const calls: number[] = [];
  const llm: LlmProvider = {
    async generate<T>() {
      calls.push(1);
      return result as LlmResult<T>;
    },
  };
  return { llm, calls };
}

describe("withFallback", () => {
  it("does not ask the fallback when the primary answers", async () => {
    const primary = provider(OK);
    const fallback = provider(OK);

    expect(await withFallback(primary.llm, fallback.llm).generate(request)).toEqual(OK);
    expect(fallback.calls).toHaveLength(0);
  });

  for (const status of ["rate-limited", "timeout", "unavailable", "not-configured"] as const) {
    it(`asks the fallback with the same request when the primary is ${status}`, async () => {
      const primary = provider({ status });
      const received: unknown[] = [];
      const fallback: LlmProvider = {
        async generate<T>(req: unknown) {
          received.push(req);
          return OK as LlmResult<T>;
        },
      };

      expect(await withFallback(primary.llm, fallback).generate(request)).toEqual(OK);
      expect(received).toEqual([request]);
    });
  }

  it("keeps the answer of the primary when it is invalid, because another provider would not fix the question", async () => {
    const primary = provider({ status: "invalid-output" });
    const fallback = provider(OK);

    expect(await withFallback(primary.llm, fallback.llm).generate(request)).toEqual({
      status: "invalid-output",
    });
    expect(fallback.calls).toHaveLength(0);
  });

  it("reports the failure of the fallback when both fail", async () => {
    const primary = provider({ status: "rate-limited" });
    const fallback = provider({ status: "timeout" });

    expect(await withFallback(primary.llm, fallback.llm).generate(request)).toEqual({
      status: "timeout",
    });
  });
});
