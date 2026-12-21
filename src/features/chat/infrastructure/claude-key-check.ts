import { z } from "zod";
import { createClaudeLlmProvider } from "./claude-llm-provider";

export type KeyVerdict = "valid" | "invalid" | "unreachable";

const PING_MAX_TOKENS = 16;
const PING = {
  system: "Antworte mit einem leeren JSON-Objekt.",
  prompt: "ping",
  schema: z.object({}),
  maxOutputTokens: PING_MAX_TOKENS,
};

// Asks the API once, as cheaply as possible, whether it knows the key. What the model answers does
// not matter. A key without balance or at its limit is still a valid key. Only a refusal
// makes it invalid, and if the API cannot be reached nothing is known.
export async function verifyClaudeKey(
  apiKey: string,
  options: { fetch?: typeof fetch; timeoutMs?: number } = {},
): Promise<KeyVerdict> {
  const result = await createClaudeLlmProvider({ apiKey, ...options }).generate(PING);

  switch (result.status) {
    case "invalid-key":
      return "invalid";
    case "timeout":
    case "unavailable":
    case "not-configured":
    // Only the shared pool of the operator reports this, never the provider itself.
    case "pool-empty":
      return "unreachable";
    case "ok":
    case "invalid-output":
    case "no-credit":
    case "rate-limited":
      return "valid";
  }
}
