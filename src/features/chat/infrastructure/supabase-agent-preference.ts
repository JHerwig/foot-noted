import type { SupabaseClient } from "@supabase/supabase-js";
import { isAgentId, type AgentId } from "../application/agents";

export type AgentPreference = {
  // Null when the user never chose. Throws on failure.
  get(userId: string): Promise<AgentId | null>;
  set(userId: string, agent: AgentId): Promise<void>;
};

// `admin` must be a client with the secret key. It never leaves the server: users cannot write
// this column themselves, so that the server decides what they may choose.
export function createSupabaseAgentPreference(admin: SupabaseClient): AgentPreference {
  return {
    async get(userId) {
      const { data, error } = await admin
        .from("profiles")
        .select("preferred_agent")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw new Error(`Reading the agent failed: ${error.message}`);
      return isAgentId(data?.preferred_agent) ? data.preferred_agent : null;
    },

    async set(userId, agent) {
      const { error } = await admin
        .from("profiles")
        .update({ preferred_agent: agent })
        .eq("id", userId);
      if (error) throw new Error(`Saving the agent failed: ${error.message}`);
    },
  };
}
