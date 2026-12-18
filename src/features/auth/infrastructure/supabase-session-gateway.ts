import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { SessionGateway } from "../application/session";
import { sessionCookieOptions } from "./session-cookies";

export type CookieJar = {
  getAll(): { name: string; value: string }[];
  setAll(cookies: { name: string; value: string; options: CookieOptions }[]): void;
};

export type SupabaseSessionGatewayConfig = {
  supabaseUrl: string;
  publishableKey: string;
  cookies: CookieJar;
  secure: boolean;
};

export function createSupabaseSessionGateway(config: SupabaseSessionGatewayConfig): SessionGateway {
  const supabase = createServerClient(config.supabaseUrl, config.publishableKey, {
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

  return {
    async signIn(credentials) {
      const { error } = await supabase.auth.signInWithPassword(credentials);
      return { ok: !error };
    },
    async signOut() {
      // Local scope: only this browser session ends, not the user's sessions on other devices.
      await supabase.auth.signOut({ scope: "local" });
    },
    async getVerifiedUserId() {
      // Without a valid session the server answers with an error and no user.
      const { data } = await supabase.auth.getUser();
      return data.user?.id ?? null;
    },
  };
}
