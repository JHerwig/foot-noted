import type { SupabaseClient } from "@supabase/supabase-js";
import { parsePreferences, type AccessPreferences } from "../domain/preferences";

export type AccessPreferencesStore = {
  // Null if the user never made a choice. Throws when it cannot be read or is not valid.
  read(userId: string): Promise<AccessPreferences | null>;
  save(userId: string, preferences: AccessPreferences): Promise<void>;
};

// With a session client a user reaches only their own row (row level security). The client with
// the secret key reads the row of the admin, whose order is the default for everybody else.
export function createSupabaseAccessPreferences(client: SupabaseClient): AccessPreferencesStore {
  return {
    async read(userId) {
      const { data, error } = await client
        .from("access_preferences")
        .select("access_order, inactive, preferred")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new Error(`Reading the access choice failed: ${error.message}`);
      if (!data) return null;

      const preferences = parsePreferences({
        order: data.access_order,
        inactive: data.inactive,
        preferred: data.preferred,
      });
      if (!preferences) throw new Error("The stored access choice is not valid");
      return preferences;
    },

    async save(userId, preferences) {
      const { error } = await client.from("access_preferences").upsert({
        user_id: userId,
        access_order: preferences.order,
        inactive: preferences.inactive,
        preferred: preferences.preferred ?? null,
      });
      if (error) throw new Error(`Saving the access choice failed: ${error.message}`);
    },
  };
}
