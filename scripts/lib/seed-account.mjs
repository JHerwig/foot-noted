// Creates an account with a profile, or resets password and role of an existing one. Shared by
// the seed scripts. Callers validate their input; this only talks to Supabase.
import { createClient } from "@supabase/supabase-js";
import { loginIdentity, parseUsername } from "../../src/features/auth/domain/username.ts";

const MIN_PASSWORD_LENGTH = 12;
const USERS_PAGE_SIZE = 200;

// Returns an error message, or undefined on success. No process.exit() anywhere in the seed
// scripts: on Windows it can abort Node with a libuv assertion while handles are closing.
export async function seedAccount({ username: rawUsername, password, role }) {
  const parsed = parseUsername(rawUsername);
  if (!parsed.ok) return `"${rawUsername}" is not a valid username (${parsed.reason})`;
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `The password of ${parsed.username} needs at least ${MIN_PASSWORD_LENGTH} characters`;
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
    const { data } = await supabase.auth.admin.listUsers({ perPage: USERS_PAGE_SIZE });
    userId = data?.users.find((user) => user.email === email)?.id;
    if (!userId) return `${parsed.username} exists but could not be found to reset its password`;
    const { error } = await supabase.auth.admin.updateUserById(userId, { password });
    if (error) return `Could not reset the password of ${parsed.username}: ${error.message}`;
  } else {
    return `Could not create ${parsed.username}: ${created.error?.message}`;
  }

  const { error } = await supabase
    .from("profiles")
    .upsert({ id: userId, username: parsed.username, role });
  if (error) return `Could not write the profile of ${parsed.username}: ${error.message}`;
  console.log(`${role} ${parsed.username} is in place`);
}

export function missingEnv(names) {
  return names.filter((name) => !process.env[name]);
}
