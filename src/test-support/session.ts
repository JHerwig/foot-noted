import {
  createSupabasePasswordAuthenticator,
  type CookieJar,
  type SupabaseSessionConfig,
} from "@/features/auth";
import { loginIdentity } from "@/features/auth/domain/username";
import type { TestUser } from "./supabase";

// A session config backed by an in-memory cookie jar, as the app has it per request.
export function emptySessionConfig(): SupabaseSessionConfig {
  const store = new Map<string, string>();
  const cookies: CookieJar = {
    getAll: () => [...store].map(([name, value]) => ({ name, value })),
    setAll: (list) => {
      for (const { name, value, options } of list) {
        if (options.maxAge === 0 || value === "") store.delete(name);
        else store.set(name, value);
      }
    },
  };
  return {
    supabaseUrl: process.env.SUPABASE_URL ?? "",
    publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY ?? "",
    cookies,
    secure: false,
  };
}

export type Credentials = Pick<TestUser, "username" | "password">;

export async function signedInSessionConfig(user: Credentials): Promise<SupabaseSessionConfig> {
  const config = emptySessionConfig();
  const outcome = await createSupabasePasswordAuthenticator(config).authenticate({
    email: loginIdentity(user.username),
    password: user.password,
  });
  if (outcome !== "signed-in") throw new Error(`Test user could not sign in: ${outcome}`);
  return config;
}

// The cookies of a session that was opened through the sign-in of the app, for a browser test
// that does not need to see the login form.
export async function sessionCookies(
  user: Credentials,
): Promise<{ name: string; value: string }[]> {
  return (await signedInSessionConfig(user)).cookies.getAll();
}
