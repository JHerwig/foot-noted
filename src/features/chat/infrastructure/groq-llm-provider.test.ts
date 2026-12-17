import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createGroqLlmProvider } from "./groq-llm-provider";

const schema = z.object({ terms: z.array(z.string()) });
const request = { system: "S", prompt: "P", schema, maxOutputTokens: 100 };

function provider(respond: (url: string, init: RequestInit) => Promise<Response> | Response) {
  const calls: { url: string; init: RequestInit }[] = [];
  const instance = createGroqLlmProvider({
    apiKey: "secret-key",
    model: "test/model",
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

const completion = (content: string | null) => ({
  choices: [{ message: { content } }],
  usage: { prompt_tokens: 12, completion_tokens: 3 },
});

describe("groq llm provider", () => {
  it("sends the prompt to the chat completions endpoint with the key and the schema", async () => {
    const { instance, calls } = provider(() => json(completion('{"terms":["a"]}')));

    await instance.generate(request);

    expect(calls[0]?.url).toBe("https://api.groq.com/openai/v1/chat/completions");
    const headers = calls[0]?.init.headers as Record<string, string>;
    expect(headers.authorization).toBe("Bearer secret-key");
    const body = JSON.parse(String(calls[0]?.init.body));
    expect(body.model).toBe("test/model");
    expect(body.messages).toEqual([
      { role: "system", content: "S" },
      { role: "user", content: "P" },
    ]);
    expect(body.max_completion_tokens).toBe(100);
    expect(body.response_format.type).toBe("json_schema");
    expect(body.response_format.json_schema.name).toBe("answer");
  });

  it("returns the validated value with the token usage", async () => {
    const { instance } = provider(() => json(completion('{"terms":["a","b"]}')));

    expect(await instance.generate(request)).toEqual({
      status: "ok",
      value: { terms: ["a", "b"] },
      usage: { inputTokens: 12, outputTokens: 3 },
    });
  });

  it("counts no tokens when the answer does not say", async () => {
    const { instance } = provider(() =>
      json({ choices: [{ message: { content: '{"terms":[]}' } }] }),
    );

    expect(await instance.generate(request)).toMatchObject({
      status: "ok",
      usage: { inputTokens: 0, outputTokens: 0 },
    });
  });

  it("maps the limit, errors and a slow answer onto the results of the port", async () => {
    expect(await provider(() => json({}, 429)).instance.generate(request)).toEqual({
      status: "rate-limited",
    });
    expect(await provider(() => json({}, 503)).instance.generate(request)).toEqual({
      status: "unavailable",
    });
    const slow = provider(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) =>
          init.signal?.addEventListener("abort", () => reject(init.signal?.reason)),
        ),
    );
    expect(await slow.instance.generate(request)).toEqual({ status: "timeout" });
  });

  it("calls an unreachable provider unavailable", async () => {
    const { instance } = provider(() => Promise.reject(new TypeError("fetch failed")));

    expect(await instance.generate(request)).toEqual({ status: "unavailable" });
  });

  it("does not use an answer without content, with the wrong shape or that is no JSON", async () => {
    expect(await provider(() => json(completion(null))).instance.generate(request)).toEqual({
      status: "invalid-output",
    });
    expect(await provider(() => json(completion('{"x":1}'))).instance.generate(request)).toEqual({
      status: "invalid-output",
    });
    expect(await provider(() => json({ choices: [] })).instance.generate(request)).toEqual({
      status: "invalid-output",
    });
    expect(
      await provider(() => new Response("<html>", { status: 200 })).instance.generate(request),
    ).toEqual({ status: "invalid-output" });
  });

  it("never puts the key into a result", async () => {
    const { instance } = provider(() => json({}, 500));

    expect(JSON.stringify(await instance.generate(request))).not.toContain("secret-key");
  });
});
