import type { SupabaseClient } from "@supabase/supabase-js";
import type { RateLimitStore } from "../application/rate-limit";

const MS_PER_SECOND = 1000;

// `admin` must be a client with the secret key. It never leaves the server.
export function createSupabaseRateLimitStore(admin: SupabaseClient): RateLimitStore {
  return {
    async recordHit(key, now, windowMs) {
      const { data, error } = await admin.rpc("record_rate_limit_hit", {
        p_key: key,
        p_now: now.toISOString(),
        p_window_seconds: Math.ceil(windowMs / MS_PER_SECOND),
      });
      if (error) throw new Error(`Recording a rate limit hit failed: ${error.message}`);
      return (data as string[]).map((hit) => new Date(hit));
    },
  };
}
