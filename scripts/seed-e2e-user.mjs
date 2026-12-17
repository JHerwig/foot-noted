// Creates the account the E2E suite signs in with. Only for local databases and CI, never for
// production: its credentials are public. It is an admin so that the suite can reach every screen.
import { missingEnv, seedAccount } from "./lib/seed-account.mjs";

const E2E_USERNAME = "e2e";
const E2E_PASSWORD = "e2e-password";

const missing = missingEnv(["SUPABASE_URL", "SUPABASE_SECRET_KEY"]);
const failure = missing.length
  ? `Missing environment variables: ${missing.join(", ")}`
  : await seedAccount({ username: E2E_USERNAME, password: E2E_PASSWORD, role: "admin" });

if (failure) {
  console.error(failure);
  process.exitCode = 1;
}
