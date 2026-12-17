import type { LlmProvider } from "../application/llm-provider";

// Used when no provider is set up, so that the rest of the app can still start and says so.
export const unconfiguredLlmProvider: LlmProvider = {
  generate: () => Promise.resolve({ status: "not-configured" }),
};
