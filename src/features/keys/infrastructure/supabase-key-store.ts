import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { KeyStore } from "../application/api-keys";

const rowSchema = z.object({ ciphertext: z.string(), hint: z.string() });

// `admin` must be a client with the secret key. It never leaves the server.
export function createSupabaseKeyStore(admin: SupabaseClient): KeyStore {
  return {
    async upsert(userId, provider, ciphertext, hint) {
      const { error } = await admin
        .from("user_api_keys")
        .upsert(
          { user_id: userId, provider, ciphertext, hint, updated_at: new Date().toISOString() },
          { onConflict: "user_id,provider" },
        );
      if (error) throw new Error(`Saving the key failed: ${error.message}`);
    },

    async remove(userId, provider) {
      const { error } = await admin
        .from("user_api_keys")
        .delete()
        .eq("user_id", userId)
        .eq("provider", provider);
      if (error) throw new Error(`Deleting the key failed: ${error.message}`);
    },

    async find(userId, provider) {
      const { data, error } = await admin
        .from("user_api_keys")
        .select("ciphertext, hint")
        .eq("user_id", userId)
        .eq("provider", provider)
        .maybeSingle();
      if (error) throw new Error(`Reading the key failed: ${error.message}`);
      return data ? rowSchema.parse(data) : null;
    },
  };
}
