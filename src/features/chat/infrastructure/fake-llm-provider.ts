import type { LlmProvider, LlmRequest, LlmResult } from "../application/llm-provider";
import { termsFromQuestion } from "../domain/search-query";

const ZERO_USAGE = { inputTokens: 0, outputTokens: 0 };

export type FakeLlmOptions = { delayMs: number };

// Candidate replies, tried in order. The first one that fits the schema of the request is the
// answer, so every use case gets a reply of the shape it asked for.
function candidates(prompt: string): unknown[] {
  return [{ understood: prompt, terms: termsFromQuestion(prompt) }];
}

// A deterministic stand-in for the E2E tests: no network, no key, no randomness. It is never
// selected in production (see the environment validation).
export function createFakeLlmProvider(options: FakeLlmOptions): LlmProvider {
  return {
    async generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>> {
      if (options.delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, options.delayMs));
      }
      for (const candidate of candidates(request.prompt)) {
        const parsed = request.schema.safeParse(candidate);
        if (parsed.success) return { status: "ok", value: parsed.data, usage: ZERO_USAGE };
      }
      return { status: "invalid-output" };
    },
  };
}
