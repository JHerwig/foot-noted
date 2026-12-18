import type { LlmProvider, LlmRequest, LlmResult } from "@/features/chat/application/llm-provider";

export type FakeReply = unknown | { fail: Exclude<LlmResult<never>["status"], "ok"> };

const ZERO_USAGE = { inputTokens: 0, outputTokens: 0 };

// Answers with the prepared replies in order and keeps the requests it got. A reply is validated
// against the schema of the request like a real answer, so a wrongly shaped reply shows up as
// `invalid-output`. `{ fail: "timeout" }` and the like simulate provider errors.
export function createFakeLlm(replies: FakeReply[]) {
  const requests: LlmRequest<unknown>[] = [];
  let next = 0;

  const provider: LlmProvider = {
    generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>> {
      requests.push(request as LlmRequest<unknown>);
      const reply = replies[next];
      next += 1;
      if (reply === undefined) return Promise.resolve({ status: "unavailable" });

      if (typeof reply === "object" && reply !== null && "fail" in reply) {
        return Promise.resolve({ status: (reply as { fail: "timeout" }).fail });
      }
      const parsed = request.schema.safeParse(reply);
      return Promise.resolve(
        parsed.success
          ? { status: "ok", value: parsed.data, usage: ZERO_USAGE }
          : { status: "invalid-output" },
      );
    },
  };
  return { provider, requests };
}
