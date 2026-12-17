import "server-only";
import { createClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { clientIpFrom, createSupabaseRateLimitStore } from "@/features/auth";
import { getRateLimitScale, getServerEnv } from "@/shared/config/server-env";

// Uses the secret key, because the counters are not reachable through the Data API.
export function getRateLimitDeps() {
  const env = getServerEnv();
  const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return {
    store: createSupabaseRateLimitStore(admin),
    now: () => new Date(),
    limitScale: getRateLimitScale(),
  };
}

export async function getClientIp(): Promise<string> {
  return clientIpFrom((await headers()).get("x-forwarded-for"));
}
