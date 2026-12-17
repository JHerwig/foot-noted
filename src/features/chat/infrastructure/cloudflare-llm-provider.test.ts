import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createCloudflareLlmProvider } from "./cloudflare-llm-provider";

const schema = z.object({ terms: z.array(z.string()) });
const request = { system: "S", prompt: "P", schema, maxOutputTokens: 100 };

function provider(respond: (url: string, init: RequestInit) => Promise<Response> | Response) {
  const calls: { url: string; init: RequestInit }[] = [];
  const instance = createCloudflareLlmProvider({
    accountId: "acc",
    apiToken: "secret-token",
    model: "@cf/test/model",
    timeoutMs: 50,
    fetch: (input, init) => {
      calls.push({ url: String(input), init: init ?? {} });
      return Promise.resolve(respond(String(input), init ?? {}));
    },
  });
  return { instance, calls };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("cloudflare llm provider", () => {
  it("sends the prompt to the model of the account with the token", async () => {
    const { instance, calls } = provider(() =>
      json({ success: true, result: { response: '{"terms":["a"]}' } }),
    );

    await instance.generate(request);

    expect(calls[0]?.url).toBe(
      "https://api.cloudflare.com/client/v4/accounts/acc/ai/run/@cf/test/model",
    );
    const headers = calls[0]?.init.headers as Record<string, string>;
    expect(headers.authorization).toBe("Bearer secret-token");
    const body = JSON.parse(String(calls[0]?.init.body));
    expect(body.messages).toEqual([
      { role: "system", content: "S" },
      { role: "user", content: "P" },
    ]);
    expect(body.max_tokens).toBe(100);
    expect(body.response_format.json_schema.properties.terms).toBeDefined();
  });

  it("reads a plain response with its token usage", async () => {
    const { instance } = provider(() =>
      json({
        success: true,
        result: {
          response: '{"terms":["a"]}',
          usage: { prompt_tokens: 11, completion_tokens: 7 },
        },
      }),
    );

    expect(await instance.generate(request)).toEqual({
      status: "ok",
      value: { terms: ["a"] },
      usage: { inputTokens: 11, outputTokens: 7 },
    });
  });

  it("reads the chat shape", async () => {
    const { instance } = provider(() =>
      json({
        success: true,
        result: { choices: [{ message: { content: '{"terms":["b"]}' } }] },
      }),
    );

    expect(await instance.generate(request)).toMatchObject({
      status: "ok",
      value: { terms: ["b"] },
      usage: { inputTokens: 0, outputTokens: 0 },
    });
  });

  it("reads the output list of the responses shape", async () => {
    const { instance } = provider(() =>
      json({
        success: true,
        result: {
          output: [{ content: [{ text: '{"terms":' }, { text: '["c"]}' }] }, { content: [{}] }],
          usage: { input_tokens: 3, output_tokens: 4 },
        },
      }),
    );

    expect(await instance.generate(request)).toEqual({
      status: "ok",
      value: { terms: ["c"] },
      usage: { inputTokens: 3, outputTokens: 4 },
    });
  });

  it("maps HTTP 429 to rate-limited and other errors to unavailable", async () => {
    expect(await provider(() => json({}, 429)).instance.generate(request)).toEqual({
      status: "rate-limited",
    });
    expect(await provider(() => json({}, 500)).instance.generate(request)).toEqual({
      status: "unavailable",
    });
  });

  it("reports an unreachable API as unavailable", async () => {
    const { instance } = provider(() => {
      throw new TypeError("fetch failed");
    });

    expect(await instance.generate(request)).toEqual({ status: "unavailable" });
  });

  it("reports a call that takes too long as a timeout", async () => {
    const { instance } = provider(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    );

    expect(await instance.generate(request)).toEqual({ status: "timeout" });
  });

  it("rejects answers that are not usable", async () => {
    const unusable = [
      new Response("not json", { status: 200 }),
      json({ success: false, result: {} }),
      json({ success: true, result: {} }),
      json({ success: true, result: { response: "kein JSON" } }),
      json({ success: true, result: { response: '{"terms":5}' } }),
    ];

    for (const response of unusable) {
      const { instance } = provider(() => response);
      expect(await instance.generate(request)).toEqual({ status: "invalid-output" });
    }
  });

  it("never puts the token into a result", async () => {
    const { instance } = provider(() => json({}, 500));

    expect(JSON.stringify(await instance.generate(request))).not.toContain("secret-token");
  });
});
