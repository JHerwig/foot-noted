import "server-only";
import {
  asOperatorProvider,
  createClaudeLlmProvider,
  createCloudflareLlmProvider,
  createFakeLlmProvider,
  createGroqLlmProvider,
  providersInOrder,
  unconfiguredLlmProvider,
  type LlmProvider,
} from "@/features/chat";
import { planAccesses, usableSharedAccesses, type Access } from "@/features/access";
import { createSupabaseOperatorKeyOwner, resolveApiKey, resolveOperatorKey } from "@/features/keys";
import { getGroqEnv, getLlmEnv, getLlmSelection } from "@/shared/config/server-env";
import { getAccessDeps, getPlanDeps } from "./access";
import { getKeyDeps } from "./keys";
import { getAdminClient } from "./supabase-admin";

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

function claudeProvider(apiKey: string | null): LlmProvider | null {
  return apiKey ? createClaudeLlmProvider({ apiKey }) : null;
}

// An access that is not set up in this installation is tried like any other and reports
// "not configured", so the next one in the order is asked.
const providerOf = (provider: LlmProvider | null): LlmProvider =>
  provider ?? unconfiguredLlmProvider;

// What the user may ask with (docs/features.md, F9): the accesses they may use and have not
// switched off, in their order. Cloudflare and Groq are two accesses of their own, the next one is
// asked at a limit, a timeout or an outage. Null when nothing is left. The fake of the E2E tests is
// for everyone, so that those tests need no keys.
//
// `skipOwnKey` leaves the own key out, for the question the user asks again with the next access
// after their key was refused or had no balance. What they may use is decided here, on the
// server, as for every question.
export async function getLlmProviderFor(
  user: { id: string; role: string },
  options: { skipOwnKey?: boolean } = {},
): Promise<LlmProvider | null> {
  const selection = getLlmSelection();
  if (selection.LLM_PROVIDER === "fake") {
    return createFakeLlmProvider({
      delayMs: selection.LLM_FAKE_DELAY_MS,
      skipOwnKey: options.skipOwnKey,
    });
  }

  const keyDeps = getKeyDeps();
  const { plan, personalKey } = await planFor(user, options.skipOwnKey ?? false);
  const operatorKey = plan.includes("operator")
    ? await resolveOperatorKey(createSupabaseOperatorKeyOwner(getAdminClient()), keyDeps)
    : null;

  const providers: Record<Access, LlmProvider | null> = {
    own: claudeProvider(personalKey),
    operator: claudeProvider(operatorKey),
    cloudflare: cloudflareProvider(),
    groq: groqProvider(),
  };
  return providersInOrder(
    plan.map((access) => {
      const provider = providerOf(providers[access]);
      return {
        name: access,
        provider: access === "operator" ? asOperatorProvider(provider) : provider,
      };
    }),
  );
}

// Whether there is another access to ask with when the own key fails. The fake of the E2E tests
// always has one.
export async function hasAccessBesidesOwnKey(user: { id: string; role: string }): Promise<boolean> {
  if (getLlmSelection().LLM_PROVIDER === "fake") return true;
  return (await planFor(user, true)).plan.length > 0;
}

async function planFor(user: { id: string; role: string }, skipOwnKey: boolean) {
  const personalKey = skipOwnKey ? null : await resolveApiKey(user.id, "claude", getKeyDeps());
  const usable = await usableSharedAccesses(user, getAccessDeps());
  const available = new Set<Access>(usable.status === "ok" ? usable.accesses : []);
  if (personalKey) available.add("own");

  const plan = await planAccesses({ userId: user.id, available }, getPlanDeps());
  return { plan, personalKey };
}
