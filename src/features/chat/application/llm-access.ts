import { activeAgent, agentOptions, type AgentId } from "./agents";
import { withFallback, REFUSED_KEY_REASONS } from "./llm-fallback";
import type { LlmProvider } from "./llm-provider";

// What a user may use (docs/features.md, F9): their own key, and the key of the operator if the
// admin allowed it. The own key comes first.
export type LlmAccess = {
  personalKey: string | null;
  operatorAllowed: boolean;
  // The agent the user chose. Without a choice, the own key comes first.
  preferred?: AgentId | null;
};

export type LlmFactories = {
  personal(key: string): LlmProvider;
  operator(): LlmProvider;
};

// Null when the user may use neither. With Claude chosen, a personal key that its provider refuses
// is replaced by the access to the operator's key, but only if the user has it.
export function providerFor(access: LlmAccess, factories: LlmFactories): LlmProvider | null {
  const options = agentOptions({
    hasPersonalKey: access.personalKey !== null,
    operatorAllowed: access.operatorAllowed,
  });
  const active = activeAgent(options, access.preferred ?? null);
  if (active === null) return null;
  // Claude is only active with a key; the second test only tells the compiler so.
  if (active === "free-tier" || access.personalKey === null) return factories.operator();

  const personal = factories.personal(access.personalKey);
  return access.operatorAllowed
    ? withFallback(personal, factories.operator(), REFUSED_KEY_REASONS)
    : personal;
}
