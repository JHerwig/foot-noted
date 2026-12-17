import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { sessionCookieOptions } from "./session-cookies";

export type CookieJar = {
  getAll(): { name: string; value: string }[];
  setAll(cookies: { name: string; value: string; options: CookieOptions }[]): void;
};

export type SupabaseSessionConfig = {
  supabaseUrl: string;
  publishableKey: string;
  cookies: CookieJar;
  secure: boolean;
};

// A Supabase client that keeps the session in cookies with our flags. Acts as the signed-in user.
export function createSessionClient(config: SupabaseSessionConfig) {
  return createServerClient(config.supabaseUrl, config.publishableKey, {
    cookies: {
      getAll: () => config.cookies.getAll(),
      setAll: (cookiesToSet) =>
        config.cookies.setAll(
          cookiesToSet.map(({ name, value, options }) => ({
            name,
            value,
            // Our flags win over whatever the library proposes.
            options: { ...options, ...sessionCookieOptions({ secure: config.secure }) },
          })),
        ),
    },
  });
}
