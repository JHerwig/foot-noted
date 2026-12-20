// The E2E suite creates and deletes accounts with the secret key and seeds an admin with public
// credentials, so it must never run against a remote database. Shared by the Playwright config
// and the seed script.
const LOCAL_HOSTNAMES = new Set(["127.0.0.1", "localhost", "[::1]"]);

// Returns an error message, or undefined if the URL points to the local machine. The message
// never contains the URL, which may carry credentials.
export function localDatabaseViolation(supabaseUrl) {
  const refusal =
    "The E2E suite only runs against a local database (127.0.0.1, localhost or [::1])";
  if (!supabaseUrl) return `SUPABASE_URL is not set. ${refusal}.`;
  try {
    if (LOCAL_HOSTNAMES.has(new URL(supabaseUrl).hostname)) return undefined;
  } catch {
    return `SUPABASE_URL is not a valid URL. ${refusal}.`;
  }
  return `SUPABASE_URL does not point to a local database. ${refusal}.`;
}
