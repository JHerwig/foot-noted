import "server-only";
import {
  createClaudeLlmProvider,
  createCloudflareLlmProvider,
  createFakeLlmProvider,
  createGroqLlmProvider,
  createSupabaseAgentPreference,
  createSupabaseTokenPool,
  providerFor,
  unconfiguredLlmProvider,
  withFallback,
  withTokenPool,
  type LlmProvider,
} from "@/features/chat";
import { createSupabaseOperatorAccess, resolveApiKey } from "@/features/keys";
import { getGroqEnv, getLlmEnv, getLlmSelection } from "@/shared/config/server-env";
import { getKeyDeps } from "./keys";
import { getAdminClient } from "./supabase-admin";

// The free tier is one agent for the user: Cloudflare first and, if it is at its limit or down,
// the same request goes to Groq (ADR 0011). Either one alone works too.
function freeTierProvider(): LlmProvider {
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

// Everyone who uses the key of the operator shares one pool of tokens.
function sharedFreeTier(): LlmProvider {
  return withTokenPool(freeTierProvider(), createSupabaseTokenPool(getAdminClient()));
}

// What the user may ask with (docs/features.md, F9): their own Claude key first, then the key of
// the operator if the user is the admin or was approved. Null when they may use neither. The fake
// of the E2E tests is for everyone, so that those tests need no keys.
export async function getLlmProviderFor(user: {
  id: string;
  role: string;
}): Promise<LlmProvider | null> {
  const selection = getLlmSelection();
  if (selection.LLM_PROVIDER === "fake") {
    return createFakeLlmProvider({ delayMs: selection.LLM_FAKE_DELAY_MS });
  }

  const operatorAllowed =
    user.role === "admin" ||
    (await createSupabaseOperatorAccess(getAdminClient())
      .isApproved(user.id)
      .catch(() => false));

  return providerFor(
    {
      personalKey: await resolveApiKey(user.id, "claude", getKeyDeps()),
      operatorAllowed,
      preferred: await createSupabaseAgentPreference(getAdminClient())
        .get(user.id)
        .catch(() => null),
    },
    { personal: (apiKey) => createClaudeLlmProvider({ apiKey }), operator: sharedFreeTier },
  );
}
