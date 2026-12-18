import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { PoolStatus, TokenPool } from "../application/token-pool";

const rowSchema = z.object({
  token_limit: z.coerce.number(),
  window_seconds: z.number(),
  window_started_at: z.string(),
  used_tokens: z.coerce.number(),
});

function toStatus(data: unknown): PoolStatus {
  const row = rowSchema.parse(data);
  return {
    tokenLimit: row.token_limit,
    windowSeconds: row.window_seconds,
    windowStartedAt: new Date(row.window_started_at),
    usedTokens: row.used_tokens,
  };
}

// `admin` must be a client with the secret key. It never leaves the server.
export function createSupabaseTokenPool(admin: SupabaseClient): TokenPool {
  return {
    async status() {
      const { data, error } = await admin.rpc("pool_status");
      if (error) throw new Error(`Reading the token pool failed: ${error.message}`);
      return toStatus(data);
    },

    async add(tokens) {
      const { data, error } = await admin.rpc("pool_add_tokens", { tokens });
      if (error) throw new Error(`Counting tokens failed: ${error.message}`);
      return toStatus(data);
    },

    async configure(settings) {
      const { error } = await admin
        .from("operator_token_pool")
        .update({ token_limit: settings.tokenLimit, window_seconds: settings.windowSeconds })
        .eq("id", true);
      if (error) throw new Error(`Saving the token pool failed: ${error.message}`);
    },
  };
}
