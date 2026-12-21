import type { LlmProvider } from "./llm-provider";

// A key of the operator that is refused or without balance is a mistake in the setup, not
// something the user can fix, so it shows as an outage. Only a personal key counts as refused or
// empty.
export function asOperatorProvider(provider: LlmProvider): LlmProvider {
  return {
    async generate(request) {
      const result = await provider.generate(request);
      return result.status === "invalid-key" || result.status === "no-credit"
        ? { status: "unavailable" }
        : result;
    },
  };
}
