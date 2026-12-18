import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseAccountGateway } from "@/features/auth";
import { getServerEnv } from "@/shared/config/server-env";

// Uses the secret key, which bypasses RLS. Only for code that has already authorized the action.
export function getAccountGateway() {
  const env = getServerEnv();
  const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return createSupabaseAccountGateway(admin);
}
