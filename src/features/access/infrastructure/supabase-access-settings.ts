import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ACCESS_SCOPES,
  SHARED_ACCESSES,
  type AccessScope,
  type AccessSettings,
  type SharedAccess,
} from "../domain/access";

export type AccessSettingsStore = {
  // Throws when a setting is missing or cannot be read, so that nobody gets more access by a gap.
  read(): Promise<AccessSettings>;
  // Whether the change went through. Only an admin changes a setting, the database decides.
  setScope(access: SharedAccess, scope: AccessScope): Promise<"changed" | "denied">;
};

const isScope = (value: unknown): value is AccessScope =>
  ACCESS_SCOPES.some((scope) => scope === value);

// `client` is a session client for a signed-in user or the client with the secret key. Reading
// works for both, changing needs an admin session: row level security refuses everyone else.
export function createSupabaseAccessSettings(client: SupabaseClient): AccessSettingsStore {
  return {
    async read() {
      const { data, error } = await client.from("access_settings").select("access, scope");
      if (error) throw new Error(`Reading the access settings failed: ${error.message}`);

      const byAccess = new Map((data ?? []).map((row) => [row.access, row.scope]));
      const settings: Partial<AccessSettings> = {};
      for (const access of SHARED_ACCESSES) {
        const scope = byAccess.get(access);
        if (!isScope(scope)) throw new Error(`The setting of the access ${access} is missing`);
        settings[access] = scope;
      }
      return settings as AccessSettings;
    },

    async setScope(access, scope) {
      const { data, error } = await client
        .from("access_settings")
        .update({ scope })
        .eq("access", access)
        .select("access");
      if (error) throw new Error(`Saving the access setting failed: ${error.message}`);
      return data.length > 0 ? "changed" : "denied";
    },
  };
}
