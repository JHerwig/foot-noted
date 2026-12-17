import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/shared/config/server-env";

// Uses the secret key, which bypasses RLS. Only for code that has already authorized the action.
export function getAdminClient() {
  const env = getServerEnv();
  return createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
