// Creates the admin account and its profile. Idempotent: an existing admin gets the configured
// password again. Needs SUPABASE_URL, SUPABASE_SECRET_KEY, ADMIN_USERNAME and ADMIN_PASSWORD.
// Changed credentials only take effect when this runs again, normally after `pnpm db:reset`.
import { createClient } from "@supabase/supabase-js";
import { loginIdentity, parseUsername } from "../src/features/auth/domain/username.ts";

const MIN_PASSWORD_LENGTH = 12;

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

// No process.exit(): on Windows it can abort Node with a libuv assertion while handles are closing.
async function main() {
  const missing = [
    "SUPABASE_URL",
    "SUPABASE_SECRET_KEY",
    "ADMIN_USERNAME",
    "ADMIN_PASSWORD",
  ].filter((name) => !process.env[name]);
  if (missing.length > 0) return fail(`Missing environment variables: ${missing.join(", ")}`);

  const parsed = parseUsername(process.env.ADMIN_USERNAME);
  if (!parsed.ok) return fail(`ADMIN_USERNAME is not a valid username (${parsed.reason})`);
  const password = process.env.ADMIN_PASSWORD;
  if (password.length < MIN_PASSWORD_LENGTH) {
    return fail(`ADMIN_PASSWORD needs at least ${MIN_PASSWORD_LENGTH} characters`);
  }

  const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const email = loginIdentity(parsed.username);

  let userId;
  const created = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.data.user) {
    userId = created.data.user.id;
  } else if (created.error?.code === "email_exists") {
    const PAGE_SIZE = 200;
    const { data } = await supabase.auth.admin.listUsers({ perPage: PAGE_SIZE });
    userId = data?.users.find((user) => user.email === email)?.id;
    if (!userId) return fail("The admin exists but could not be found to reset its password.");
    const { error } = await supabase.auth.admin.updateUserById(userId, { password });
    if (error) return fail(`Could not reset the admin password: ${error.message}`);
  } else {
    return fail(`Could not create the admin: ${created.error?.message}`);
  }

  const { error } = await supabase
    .from("profiles")
    .upsert({ id: userId, username: parsed.username, role: "admin" });
  if (error) return fail(`Could not write the admin profile: ${error.message}`);

  console.log(`Admin ${parsed.username} is in place`);
}

await main();
