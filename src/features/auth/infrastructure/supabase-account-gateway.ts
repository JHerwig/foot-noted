import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountGateway } from "../application/register";
import { loginIdentity } from "../domain/username";

const LIMIT_REACHED_ERROR_CODE = "P0001";

// `admin` must be a client with the secret key. It never leaves the server.
export function createSupabaseAccountGateway(admin: SupabaseClient): AccountGateway {
  return {
    async createAccount({ username, password }, maxAccounts) {
      const created = await admin.auth.admin.createUser({
        email: loginIdentity(username),
        password,
        email_confirm: true,
      });
      if (created.error) {
        return created.error.code === "email_exists" ? "username-taken" : "unavailable";
      }
      const userId = created.data.user.id;

      const { error } = await admin.rpc("create_profile_within_limit", {
        p_id: userId,
        p_username: username,
        p_max_accounts: maxAccounts,
      });
      if (!error) return "created";

      // Auth user and profile exist together or not at all.
      await admin.auth.admin.deleteUser(userId);
      return error.code === LIMIT_REACHED_ERROR_CODE ? "limit-reached" : "unavailable";
    },
  };
}
