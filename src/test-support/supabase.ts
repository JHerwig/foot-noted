import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { loginIdentity } from "@/features/auth/domain/username";

// Helpers for integration tests that talk to a real Supabase (local in CI, the preview project
// locally). They read the environment directly because tests do not run inside Next.js.
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

const createdUserIds: string[] = [];

export function adminClient(): SupabaseClient {
  return createClient(env("SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), noSession);
}

export function anonymousClient(): SupabaseClient {
  return createClient(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), noSession);
}

export function trackUser(id: string): void {
  createdUserIds.push(id);
}

export type TestUser = { id: string; username: string; password: string };

export async function createTestUser(
  options: { role?: "user" | "admin"; isProtected?: boolean } = {},
): Promise<TestUser> {
  const admin = adminClient();
  const username = `t-${randomUUID().slice(0, 8)}`;
  const password = `pw-${randomUUID()}`;

  const { data, error } = await admin.auth.admin.createUser({
    email: loginIdentity(username),
    password,
    email_confirm: true,
  });
  if (error) throw error;
  createdUserIds.push(data.user.id);

  const { error: profileError } = await admin.from("profiles").insert({
    id: data.user.id,
    username,
    role: options.role ?? "user",
    is_protected: options.isProtected ?? false,
  });
  if (profileError) throw profileError;

  return { id: data.user.id, username, password };
}

export async function signedInClient(user: TestUser): Promise<SupabaseClient> {
  const client = anonymousClient();
  const { error } = await client.auth.signInWithPassword({
    email: loginIdentity(user.username),
    password: user.password,
  });
  if (error) throw error;
  return client;
}

// Deleting the auth user cascades to the profile. Protected users and admins can only be
// removed after lifting the protection, which cleanup does through the service role.
export async function deleteCreatedUsers(): Promise<void> {
  const admin = adminClient();
  await admin
    .from("profiles")
    .update({ is_protected: false, role: "user" })
    .in("id", createdUserIds);
  await Promise.all(createdUserIds.map((id) => admin.auth.admin.deleteUser(id)));
  createdUserIds.length = 0;
}
