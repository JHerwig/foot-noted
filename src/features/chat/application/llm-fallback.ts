import type { LlmProvider, LlmResult } from "./llm-provider";

// Reasons for which the same request is worth a try at another provider (ADR 0011): the first
// one is at its limit, down, too slow or not set up. An invalid answer is not one of them.
type Reason = LlmResult<unknown>["status"];

export const FREE_TIER_REASONS: readonly Reason[] = [
  "rate-limited",
  "timeout",
  "unavailable",
  "not-configured",
];

// A personal key is replaced by the next one only when it is refused. At its limit it is not:
// the user sees that and decides (docs/features.md, F9).
export const REFUSED_KEY_REASONS: readonly Reason[] = ["invalid-key"];

// The user sees one provider: the switch happens here on the server and is not shown.
export function withFallback(
  primary: LlmProvider,
  fallback: LlmProvider,
  reasons: readonly Reason[] = FREE_TIER_REASONS,
): LlmProvider {
  return {
    async generate(request) {
      const result = await primary.generate(request);
      return reasons.includes(result.status) ? fallback.generate(request) : result;
    },
  };
}
