import { z } from "zod";
import type { CurrentUser, PasswordAuthenticator, UserGateway } from "../application/authenticate";
import { createSessionClient, type SupabaseSessionConfig } from "./supabase-session-client";

const profileSchema = z.object({ username: z.string(), role: z.enum(["user", "admin"]) });

const INVALID_CREDENTIALS_CODE = "invalid_credentials";

export function createSupabasePasswordAuthenticator(
  config: SupabaseSessionConfig,
): PasswordAuthenticator {
  const supabase = createSessionClient(config);

  return {
    async authenticate(credentials) {
      const { error } = await supabase.auth.signInWithPassword(credentials);
      if (!error) return "signed-in";
      return error.code === INVALID_CREDENTIALS_CODE ? "invalid-credentials" : "unavailable";
    },
  };
}

export function createSupabaseUserGateway(config: SupabaseSessionConfig): UserGateway {
  const supabase = createSessionClient(config);

  return {
    async getCurrentUser(): Promise<CurrentUser | null> {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return null;

      // RLS lets a user read only their own profile.
      const { data: profile } = await supabase
        .from("profiles")
        .select("username, role")
        .eq("id", auth.user.id)
        .maybeSingle();
      const parsed = profileSchema.safeParse(profile);
      return parsed.success ? { id: auth.user.id, ...parsed.data } : null;
    },
  };
}
