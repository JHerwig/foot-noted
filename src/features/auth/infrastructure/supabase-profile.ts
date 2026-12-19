import { z } from "zod";
import type { CredentialGateway, ProfileGateway } from "../application/profile";
import { createSessionClient, type SupabaseSessionConfig } from "./supabase-session-client";

const detailsSchema = z.object({ email: z.string().nullable(), is_protected: z.boolean() });

// Both gateways act as the signed-in user, so RLS and the protection triggers apply (ADR 0006).
export function createSupabaseProfileGateway(config: SupabaseSessionConfig): ProfileGateway {
  const supabase = createSessionClient(config);

  async function currentUserId(): Promise<string | null> {
    const { data } = await supabase.auth.getUser();
    return data.user?.id ?? null;
  }

  return {
    async getDetails() {
      const id = await currentUserId();
      if (!id) return null;

      const { data } = await supabase
        .from("profiles")
        .select("email, is_protected")
        .eq("id", id)
        .maybeSingle();
      const parsed = detailsSchema.safeParse(data);
      return parsed.success
        ? { email: parsed.data.email, isProtected: parsed.data.is_protected }
        : null;
    },

    async updateEmail(email) {
      const id = await currentUserId();
      if (!id) return "unavailable";

      const { error } = await supabase.from("profiles").update({ email }).eq("id", id);
      return error ? "unavailable" : "updated";
    },
  };
}

export function createSupabaseCredentialGateway(config: SupabaseSessionConfig): CredentialGateway {
  const supabase = createSessionClient(config);

  return {
    async changePassword(newPassword) {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      return error ? "unavailable" : "changed";
    },
  };
}
