import { describe, expect, it } from "vitest";
import { z } from "zod";
import { namedProvider, providersInOrder } from "./llm-chain";
import type { LlmProvider, LlmResult } from "./llm-provider";

const request = { system: "s", prompt: "p", schema: z.object({}), maxOutputTokens: 1 };
const USAGE = { inputTokens: 0, outputTokens: 0 };

const answering = (result: LlmResult<unknown>): LlmProvider => ({
  async generate<T>() {
    return result as LlmResult<T>;
  },
});

describe("namedProvider", () => {
  it("marks an answer with the name of the access", async () => {
    const provider = namedProvider("groq", answering({ status: "ok", value: {}, usage: USAGE }));

    expect(await provider.generate(request)).toMatchObject({ status: "ok", provider: "groq" });
  });

  it("leaves a failure as it is", async () => {
    const provider = namedProvider("groq", answering({ status: "no-credit" }));

    expect(await provider.generate(request)).toEqual({ status: "no-credit" });
  });

  it("names the access that answered after the chain moved on", async () => {
    const chain = providersInOrder([
      {
        name: "cloudflare",
        provider: namedProvider("cloudflare", answering({ status: "rate-limited" })),
      },
      {
        name: "groq",
        provider: namedProvider("groq", answering({ status: "ok", value: {}, usage: USAGE })),
      },
    ]);

    expect(await chain?.generate(request)).toMatchObject({ status: "ok", provider: "groq" });
  });
});
