// E2E and integration tests create and delete accounts with the secret key and seed an admin with
// public credentials, so they must never run against a remote database. Shared by the Playwright
// config, the Vitest setup and the seed script.
const LOCAL_HOSTNAMES = new Set(["127.0.0.1", "localhost", "[::1]"]);

// Returns an error message, or undefined if the URL points to the local machine. The message
// never contains the URL, which may carry credentials.
export function localDatabaseViolation(url, name = "SUPABASE_URL") {
  const refusal =
    "E2E and integration tests only run against a local database (127.0.0.1, localhost or [::1])";
  if (!url) return `${name} is not set. ${refusal}.`;
  try {
    if (LOCAL_HOSTNAMES.has(new URL(url).hostname)) return undefined;
  } catch {
    return `${name} is not a valid URL. ${refusal}.`;
  }
  return `${name} does not point to a local database. ${refusal}.`;
}

// The tests reach the database through the Supabase API and directly through DATABASE_URL.
export function testDatabaseViolation(env) {
  return (
    localDatabaseViolation(env.SUPABASE_URL) ??
    (env.DATABASE_URL ? localDatabaseViolation(env.DATABASE_URL, "DATABASE_URL") : undefined)
  );
}
