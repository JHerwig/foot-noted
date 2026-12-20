// Maps `supabase status -o json` to the variables of .env.example. Shared by CI and local test runs.

// Returns the variables, or throws naming the one the CLI did not report.
export function supabaseEnv(status) {
  // Newer CLI versions report PUBLISHABLE_KEY and SECRET_KEY, older ones ANON_KEY and SERVICE_ROLE_KEY.
  const env = {
    SUPABASE_URL: status.API_URL,
    SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY ?? status.ANON_KEY,
    SUPABASE_SECRET_KEY: status.SECRET_KEY ?? status.SERVICE_ROLE_KEY,
    DATABASE_URL: status.DB_URL,
  };
  const missing = Object.keys(env).find((name) => !env[name]);
  if (missing) throw new Error(`supabase status did not report a value for ${missing}`);
  return env;
}
