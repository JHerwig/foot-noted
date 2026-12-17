import "server-only";
import {
  activeAgent,
  agentOptions,
  createSupabaseAgentPreference,
  type AgentId,
  type AgentOption,
} from "@/features/chat";
import { createSupabaseOperatorAccess, readKeyStatus } from "@/features/keys";
import { getKeyDeps } from "./keys";
import { getAdminClient } from "./supabase-admin";

export type AgentState = {
  agents: AgentOption[];
  active: AgentId | null;
  keyHint: string | null;
  operatorAllowed: boolean;
};

// What the user may ask with. Anything that cannot be read counts as "not available", so that a
// failure never gives access.
export async function getAgentState(user: { id: string; role: string }): Promise<AgentState> {
  const admin = getAdminClient();
  const [key, approved, preferred] = await Promise.all([
    readKeyStatus(user.id, "claude", getKeyDeps()),
    createSupabaseOperatorAccess(admin)
      .isApproved(user.id)
      .catch(() => false),
    createSupabaseAgentPreference(admin)
      .get(user.id)
      .catch(() => null),
  ]);
  const operatorAllowed = user.role === "admin" || approved;
  const agents = agentOptions({ hasPersonalKey: key.status === "set", operatorAllowed });
  return {
    agents,
    active: activeAgent(agents, preferred),
    keyHint: key.status === "set" ? key.hint : null,
    operatorAllowed,
  };
}
