import type { SessionGateway } from "../application/session";
import {
  createSessionClient,
  type CookieJar,
  type SupabaseSessionConfig,
} from "./supabase-session-client";

export type { CookieJar };
export type SupabaseSessionGatewayConfig = SupabaseSessionConfig;

export function createSupabaseSessionGateway(config: SupabaseSessionGatewayConfig): SessionGateway {
  const supabase = createSessionClient(config);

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
