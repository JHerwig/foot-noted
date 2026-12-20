import "server-only";
import {
  createCloudflareLlmProvider,
  createFakeLlmProvider,
  unconfiguredLlmProvider,
  type LlmProvider,
} from "@/features/chat";
import { getLlmEnv, getLlmSelection } from "@/shared/config/server-env";

export function getLlmProvider(): LlmProvider {
  const selection = getLlmSelection();
  if (selection.LLM_PROVIDER === "fake") {
    return createFakeLlmProvider({ delayMs: selection.LLM_FAKE_DELAY_MS });
  }
  const env = getLlmEnv();
  if (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_API_TOKEN) return unconfiguredLlmProvider;
  return createCloudflareLlmProvider({
    accountId: env.CLOUDFLARE_ACCOUNT_ID,
    apiToken: env.CLOUDFLARE_API_TOKEN,
    model: env.LLM_MODEL,
  });
}
