import { withFallback, REFUSED_KEY_REASONS } from "./llm-fallback";
import type { LlmProvider } from "./llm-provider";

// What a user may use (docs/features.md, F9): their own key, and the key of the operator if the
// admin allowed it. The own key comes first.
export type LlmAccess = { personalKey: string | null; operatorAllowed: boolean };

export type LlmFactories = {
  personal(key: string): LlmProvider;
  operator(): LlmProvider;
};

// Null when the user may use neither. If the personal key is refused by its provider, the
// operator's access is tried, but only if the user has it.
export function providerFor(access: LlmAccess, factories: LlmFactories): LlmProvider | null {
  const personal = access.personalKey ? factories.personal(access.personalKey) : null;
  if (!access.operatorAllowed) return personal;

  const operator = factories.operator();
  return personal ? withFallback(personal, operator, REFUSED_KEY_REASONS) : operator;
}
