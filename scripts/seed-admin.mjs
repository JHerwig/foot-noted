// Creates the admin account from ADMIN_USERNAME and ADMIN_PASSWORD. Idempotent. Changed
// credentials only take effect when this runs again, normally after `pnpm db:reset`.
import { localDatabaseViolation } from "./lib/local-database.mjs";
import { missingEnv, seedAccount } from "./lib/seed-account.mjs";

const missing = missingEnv([
  "SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
  "ADMIN_USERNAME",
  "ADMIN_PASSWORD",
]);
const failure = missing.length
  ? `Missing environment variables: ${missing.join(", ")}`
  : (localDatabaseViolation(process.env.SUPABASE_URL) ??
    (await seedAccount({
      username: process.env.ADMIN_USERNAME,
      password: process.env.ADMIN_PASSWORD,
      role: "admin",
    })));

if (failure) {
  console.error(failure);
  process.exitCode = 1;
}
