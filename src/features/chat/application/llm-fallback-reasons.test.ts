import { describe, expect, it } from "vitest";
import { z } from "zod";
import { withFallback } from "./llm-fallback";
import type { LlmProvider, LlmResult } from "./llm-provider";

const request = { system: "s", prompt: "p", schema: z.object({}), maxOutputTokens: 1 };

const fixed = (result: LlmResult<unknown>): LlmProvider => ({
  async generate<T>() {
    return result as LlmResult<T>;
  },
});

describe("withFallback with its own reasons", () => {
  it("switches only for the reasons it is given", async () => {
    const primary = fixed({ status: "rate-limited" });
    const fallback = fixed({ status: "unavailable" });

    expect(await withFallback(primary, fallback, ["rate-limited"]).generate(request)).toEqual({
      status: "unavailable",
    });
    expect(await withFallback(primary, fallback, ["invalid-key"]).generate(request)).toEqual({
      status: "rate-limited",
    });
  });
});
