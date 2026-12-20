import { describe, expect, it } from "vitest";
import { z } from "zod";
import { unconfiguredLlmProvider } from "./unconfigured-llm-provider";

describe("unconfiguredLlmProvider", () => {
  it("says that no provider is set up", async () => {
    const result = await unconfiguredLlmProvider.generate({
      system: "",
      prompt: "",
      schema: z.object({}),
      maxOutputTokens: 1,
    });

    expect(result).toEqual({ status: "not-configured" });
  });
});
