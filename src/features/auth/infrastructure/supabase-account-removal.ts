import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountRemovalGateway } from "../application/delete-account";

// `admin` must be a client with the secret key. It never leaves the server.
export function createSupabaseAccountRemovalGateway(admin: SupabaseClient): AccountRemovalGateway {
  return {
    async deleteAccount(userId) {
      // The protection trigger from ADR 0006 still rejects admins and protected users here.
      const { error } = await admin.auth.admin.deleteUser(userId);
      return error ? "unavailable" : "deleted";
    },
  };
}
