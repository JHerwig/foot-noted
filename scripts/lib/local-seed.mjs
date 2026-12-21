// The seed scripts create accounts with the secret key, so they only ever write to the local
// Supabase, whatever .env.local points to (ADR 0015). Same rule as the test commands.
import { usesLocalStack } from "./local-stack.mjs";
import { supabaseEnv } from "./supabase-env.mjs";

// Returns the environment for a seed script: the local Supabase replaces the connection
// settings. `status` is `supabase status -o json`, or undefined if the stack is not running.
export function localSeedEnv({ env, status }) {
  if (!usesLocalStack(env)) return env;
  if (!status) {
    throw new Error("The local Supabase is not running. Start it with `pnpm db:start`.");
  }
  return { ...env, ...supabaseEnv(status) };
}
