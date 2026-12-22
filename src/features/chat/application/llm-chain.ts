import type { LlmProvider, LlmRequest, LlmResult } from "./llm-provider";

type Reason = LlmResult<unknown>["status"];

// Reasons for which the same request is tried at the next access: the first one is at its limit,
// down, too slow, not set up or, for the key of the operator, its shared pool is used up. A refused key, a key without balance and an invalid answer are
// not: the user sees them and decides (docs/features.md, F9).
const MOVE_ON: readonly Reason[] = [
  "rate-limited",
  "timeout",
  "unavailable",
  "not-configured",
  "pool-empty",
];

// Marks every answer of `provider` with the name of its access, so that whoever asked can tell
// which one of the chain answered after a switch.
export function namedProvider(name: string, provider: LlmProvider): LlmProvider {
  return {
    async generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>> {
      const result = await provider.generate(request);
      return result.status === "ok" ? { ...result, provider: name } : result;
    },
  };
}

export type ChainEntry = { name: string; provider: LlmProvider };

// The user sees one provider: the switch happens here on the server and is not shown. Null when
// there is nothing to ask.
export function providersInOrder(entries: readonly ChainEntry[]): LlmProvider | null {
  if (entries.length === 0) return null;

  return {
    async generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>> {
      let result: LlmResult<T> = { status: "not-configured" };
      for (const entry of entries) {
        result = await entry.provider.generate(request);
        if (!MOVE_ON.includes(result.status)) return result;
      }
      return result;
    },
  };
}
