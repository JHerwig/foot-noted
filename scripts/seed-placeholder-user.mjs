// Creates the placeholder user that every login signs in as until real authentication (M2).
// Idempotent: an existing user gets the configured password again. Needs SUPABASE_URL,
// SUPABASE_SECRET_KEY, PLACEHOLDER_USER_EMAIL and PLACEHOLDER_USER_PASSWORD in the environment.
import { createClient } from "@supabase/supabase-js";

const required = [
  "SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
  "PLACEHOLDER_USER_EMAIL",
  "PLACEHOLDER_USER_PASSWORD",
];
const missing = required.filter((name) => !process.env[name]);
if (missing.length > 0) {
  console.error(`Missing environment variables: ${missing.join(", ")}`);
  process.exitCode = 1;
}

// No process.exit(): on Windows it can abort Node with a libuv assertion while handles are closing.
async function main() {
  const email = process.env.PLACEHOLDER_USER_EMAIL;
  const password = process.env.PLACEHOLDER_USER_PASSWORD;
  const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error: createError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (!createError) {
    console.log(`Created placeholder user ${email}`);
    return;
  }

  if (createError.code !== "email_exists") {
    console.error(`Could not create the placeholder user: ${createError.message}`);
    process.exitCode = 1;
    return;
  }

  const PAGE_SIZE = 200;
  const { data, error: listError } = await supabase.auth.admin.listUsers({ perPage: PAGE_SIZE });
  const existing = data?.users.find((user) => user.email === email);
  if (listError || !existing) {
    console.error("The placeholder user exists but could not be found to reset its password.");
    process.exitCode = 1;
    return;
  }

  const { error: updateError } = await supabase.auth.admin.updateUserById(existing.id, {
    password,
  });
  if (updateError) {
    console.error(`Could not reset the placeholder password: ${updateError.message}`);
    process.exitCode = 1;
    return;
  }
  console.log(`Placeholder user ${email} already existed, password reset`);
}

if (!process.exitCode) await main();
