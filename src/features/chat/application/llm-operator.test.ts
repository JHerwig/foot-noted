import { describe, expect, it } from "vitest";
import { z } from "zod";
import { asOperatorProvider } from "./llm-operator";
import type { LlmProvider, LlmResult } from "./llm-provider";

const request = { system: "s", prompt: "p", schema: z.object({}), maxOutputTokens: 1 };

function returning(result: LlmResult<unknown>): LlmProvider {
  return {
    async generate<T>() {
      return result as LlmResult<T>;
    },
  };
}

describe("asOperatorProvider", () => {
  it.each(["invalid-key", "no-credit"] as const)(
    "shows %s of the key of the operator as an outage, it is not the user's key",
    async (status) => {
      expect(await asOperatorProvider(returning({ status })).generate(request)).toEqual({
        status: "unavailable",
      });
    },
  );

  it.each(["rate-limited", "timeout", "unavailable", "invalid-output", "not-configured"] as const)(
    "leaves %s as it is",
    async (status) => {
      expect(await asOperatorProvider(returning({ status })).generate(request)).toEqual({
        status,
      });
    },
  );

  it("leaves an answer as it is", async () => {
    const ok: LlmResult<unknown> = {
      status: "ok",
      value: {},
      usage: { inputTokens: 1, outputTokens: 2 },
    };

    expect(await asOperatorProvider(returning(ok)).generate(request)).toEqual(ok);
  });
});
