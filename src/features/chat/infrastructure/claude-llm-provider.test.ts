import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createClaudeLlmProvider } from "./claude-llm-provider";

const schema = z.object({ terms: z.array(z.string()) });
const request = { system: "S", prompt: "P", schema, maxOutputTokens: 100 };
const KEY = "sk-ant-secret-key-0000000000";

function provider(respond: (url: string, init: RequestInit) => Promise<Response> | Response) {
  const calls: { url: string; init: RequestInit }[] = [];
  const instance = createClaudeLlmProvider({
    apiKey: KEY,
    model: "claude-test",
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

const message = (text: string) => ({
  content: [{ type: "text", text }],
  usage: { input_tokens: 20, output_tokens: 5 },
});

describe("claude llm provider", () => {
  it("sends the prompt with the key of the user and the schema in the system prompt", async () => {
    const { instance, calls } = provider(() => json(message('{"terms":["a"]}')));

    await instance.generate(request);

    expect(calls[0]?.url).toBe("https://api.anthropic.com/v1/messages");
    const headers = calls[0]?.init.headers as Record<string, string>;
    expect(headers["x-api-key"]).toBe(KEY);
    expect(headers["anthropic-version"]).toBe("2023-06-01");
    const body = JSON.parse(String(calls[0]?.init.body));
    expect(body.model).toBe("claude-test");
    expect(body.max_tokens).toBe(100);
    expect(body.system).toContain("S");
    expect(body.system).toContain('"terms"');
    expect(body.messages).toEqual([{ role: "user", content: "P" }]);
  });

  it("uses a current model when none is given", async () => {
    const calls: string[] = [];
    const instance = createClaudeLlmProvider({
      apiKey: KEY,
      fetch: (_input, init) => {
        calls.push(String(init?.body));
        return Promise.resolve(json(message('{"terms":[]}')));
      },
    });

    await instance.generate(request);

    expect(JSON.parse(calls[0] ?? "{}").model).toBe("claude-sonnet-5-5");
  });

  it("returns the validated value with the token usage", async () => {
    const { instance } = provider(() => json(message('Hier: {"terms":["a","b"]}')));

    expect(await instance.generate(request)).toEqual({
      status: "ok",
      value: { terms: ["a", "b"] },
      usage: { inputTokens: 20, outputTokens: 5 },
    });
  });

  it("counts no tokens when the answer does not say", async () => {
    const { instance } = provider(() =>
      json({ content: [{ type: "text", text: '{"terms":[]}' }] }),
    );

    expect(await instance.generate(request)).toMatchObject({
      usage: { inputTokens: 0, outputTokens: 0 },
    });
  });

  it("tells a refused key from the other failures", async () => {
    expect(await provider(() => json({}, 401)).instance.generate(request)).toEqual({
      status: "invalid-key",
    });
    expect(await provider(() => json({}, 403)).instance.generate(request)).toEqual({
      status: "invalid-key",
    });
    expect(await provider(() => json({}, 429)).instance.generate(request)).toEqual({
      status: "rate-limited",
    });
    expect(await provider(() => json({}, 529)).instance.generate(request)).toEqual({
      status: "unavailable",
    });
  });

  it("calls a slow or unreachable provider by its name", async () => {
    const slow = provider(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) =>
          init.signal?.addEventListener("abort", () => reject(init.signal?.reason)),
        ),
    );
    expect(await slow.instance.generate(request)).toEqual({ status: "timeout" });

    const down = provider(() => Promise.reject(new TypeError("fetch failed")));
    expect(await down.instance.generate(request)).toEqual({ status: "unavailable" });
  });

  it("does not use an answer without text, with the wrong shape or that is no JSON", async () => {
    expect(
      await provider(() => json({ content: [{ type: "tool_use" }] })).instance.generate(request),
    ).toEqual({ status: "invalid-output" });
    expect(await provider(() => json(message('{"x":1}'))).instance.generate(request)).toEqual({
      status: "invalid-output",
    });
    expect(await provider(() => json({ nope: true })).instance.generate(request)).toEqual({
      status: "invalid-output",
    });
  });

  it("never puts the key into a result", async () => {
    const { instance } = provider(() => json({}, 401));

    expect(JSON.stringify(await instance.generate(request))).not.toContain(KEY);
  });
});

describe("claude llm provider without credit", () => {
  // The answer of the API for a valid key whose balance is used up.
  const noCredit = {
    type: "error",
    error: {
      type: "invalid_request_error",
      message:
        "Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.",
    },
  };

  it("reports a used up balance as its own result, not as an outage or a refused key", async () => {
    const { instance } = provider(() => json(noCredit, 400));

    expect(await instance.generate(request)).toEqual({ status: "no-credit" });
  });

  it("keeps any other bad request an outage", async () => {
    const other = {
      type: "error",
      error: { type: "invalid_request_error", message: "max_tokens" },
    };

    expect(await provider(() => json(other, 400)).instance.generate(request)).toEqual({
      status: "unavailable",
    });
    expect(
      await provider(() => new Response("oops", { status: 400 })).instance.generate(request),
    ).toEqual({
      status: "unavailable",
    });
  });
});
