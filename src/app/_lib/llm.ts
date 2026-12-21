import "server-only";
import {
  createClaudeLlmProvider,
  createCloudflareLlmProvider,
  createFakeLlmProvider,
  createGroqLlmProvider,
  providerFor,
  unconfiguredLlmProvider,
  withFallback,
  type LlmProvider,
} from "@/features/chat";
import { usableSharedAccesses, type SharedAccess } from "@/features/access";
import { resolveApiKey } from "@/features/keys";
import { getGroqEnv, getLlmEnv, getLlmSelection } from "@/shared/config/server-env";
import { getAccessDeps } from "./access";
import { getKeyDeps } from "./keys";

// The free tier is one agent for the user: Cloudflare first and, if it is at its limit or down,
// the same request goes to Groq (ADR 0011). Either one alone works too. Only the accesses the user
// may use are taken into account.
function freeTierProvider(allowed: readonly SharedAccess[]): LlmProvider {
  const cloudflare = allowed.includes("cloudflare") ? cloudflareProvider() : null;
  const groq = allowed.includes("groq") ? groqProvider() : null;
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

// What the user may ask with (docs/features.md, F9): their own Claude key first, then the accesses
// of the operator that the admin allows for them (settings per access, approval, admin). Null when
// they may use neither. The fake of the E2E tests is for everyone, so that those tests need no keys.
export async function getLlmProviderFor(user: {
  id: string;
  role: string;
}): Promise<LlmProvider | null> {
  const selection = getLlmSelection();
  if (selection.LLM_PROVIDER === "fake") {
    return createFakeLlmProvider({ delayMs: selection.LLM_FAKE_DELAY_MS });
  }

  const usable = await usableSharedAccesses(user, getAccessDeps());
  const shared = usable.status === "ok" ? usable.accesses : [];
  const operatorAllowed = shared.includes("cloudflare") || shared.includes("groq");

  return providerFor(
    { personalKey: await resolveApiKey(user.id, "claude", getKeyDeps()), operatorAllowed },
    {
      personal: (apiKey) => createClaudeLlmProvider({ apiKey }),
      operator: () => freeTierProvider(shared),
    },
  );
}
