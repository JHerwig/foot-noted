import type { LlmProvider, LlmResult } from "./llm-provider";

// Reasons for which the same request is worth a try at another provider (ADR 0011): the first
// one is at its limit, down, too slow or not set up. An invalid answer is not one of them.
const TRY_FALLBACK: ReadonlySet<LlmResult<unknown>["status"]> = new Set([
  "rate-limited",
  "timeout",
  "unavailable",
  "not-configured",
]);

// The user sees one provider: the switch happens here on the server and is not shown.
export function withFallback(primary: LlmProvider, fallback: LlmProvider): LlmProvider {
  return {
    async generate(request) {
      const result = await primary.generate(request);
      return TRY_FALLBACK.has(result.status) ? fallback.generate(request) : result;
    },
  };
}
