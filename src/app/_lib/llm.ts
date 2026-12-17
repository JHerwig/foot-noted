import "server-only";
import {
  createCloudflareLlmProvider,
  createFakeLlmProvider,
  createGroqLlmProvider,
  unconfiguredLlmProvider,
  withFallback,
  type LlmProvider,
} from "@/features/chat";
import { getGroqEnv, getLlmEnv, getLlmSelection } from "@/shared/config/server-env";

// The free tier is one agent for the user: Cloudflare first and, if it is at its limit or down,
// the same request goes to Groq (ADR 0011). Either one alone works too.
export function getLlmProvider(): LlmProvider {
  const selection = getLlmSelection();
  if (selection.LLM_PROVIDER === "fake") {
    return createFakeLlmProvider({ delayMs: selection.LLM_FAKE_DELAY_MS });
  }

  const cloudflare = cloudflareProvider();
  const groq = groqProvider();
  return withFallback(
    cloudflare ?? groq ?? unconfiguredLlmProvider,
    groq ?? unconfiguredLlmProvider,
  );
}

function cloudflareProvider(): LlmProvider | null {
  const env = getLlmEnv();
  if (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_API_TOKEN) return null;
  return createCloudflareLlmProvider({
    accountId: env.CLOUDFLARE_ACCOUNT_ID,
    apiToken: env.CLOUDFLARE_API_TOKEN,
    model: env.LLM_MODEL,
  });
}

function groqProvider(): LlmProvider | null {
  const env = getGroqEnv();
  return env.GROQ_API_KEY
    ? createGroqLlmProvider({ apiKey: env.GROQ_API_KEY, model: env.GROQ_MODEL })
    : null;
}
