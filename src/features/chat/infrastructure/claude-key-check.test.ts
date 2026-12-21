import { describe, expect, it } from "vitest";
import { verifyClaudeKey } from "./claude-key-check";

const KEY = "sk-ant-secret-key-0000000000";

function check(respond: (signal: AbortSignal | null | undefined) => Response | Promise<Response>) {
  return verifyClaudeKey(KEY, {
    fetch: (_input, init) => Promise.resolve(respond(init?.signal)),
    timeoutMs: 50,
  });
}

// Like a real fetch: it ends with the reason of the signal once the time is up.
const hang = (signal: AbortSignal | null | undefined) =>
  new Promise<Response>((_resolve, reject) => {
    signal?.addEventListener("abort", () => reject(signal.reason));
  });

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("verifyClaudeKey", () => {
  it("accepts a key the API answers with", async () => {
    const ok = {
      content: [{ type: "text", text: "{}" }],
      usage: { input_tokens: 5, output_tokens: 1 },
    };

    expect(await check(() => json(ok, 200))).toBe("valid");
  });

  it("accepts a key whose balance is used up, it is a valid key", async () => {
    const noCredit = {
      type: "error",
      error: { type: "invalid_request_error", message: "Your credit balance is too low." },
    };

    expect(await check(() => json(noCredit, 400))).toBe("valid");
  });

  it("accepts a key that is at its rate limit, the API knows it", async () => {
    expect(await check(() => json({}, 429))).toBe("valid");
  });

  it("refuses a key the API rejects", async () => {
    expect(await check(() => json({}, 401))).toBe("invalid");
    expect(await check(() => json({}, 403))).toBe("invalid");
  });

  it("cannot tell when the API is down or too slow", async () => {
    expect(await check(() => json({}, 500))).toBe("unreachable");
    expect(await check(() => Promise.reject(new TypeError("offline")) as never)).toBe(
      "unreachable",
    );
    expect(await check(hang)).toBe("unreachable");
  });
});
