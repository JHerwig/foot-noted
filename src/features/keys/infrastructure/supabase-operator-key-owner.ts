import type { SupabaseClient } from "@supabase/supabase-js";
import type { OperatorKeyOwner } from "../application/operator-key";

// `admin` must be a client with the secret key. It never leaves the server.
export function createSupabaseOperatorKeyOwner(admin: SupabaseClient): OperatorKeyOwner {
  return {
    async findId() {
      const { data, error } = await admin
        .from("profiles")
        .select("id")
        .eq("role", "admin")
        .order("id")
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(`Looking for the admin failed: ${error.message}`);
      return data?.id ?? null;
    },
  };
}
