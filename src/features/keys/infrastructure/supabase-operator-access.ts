import type { SupabaseClient } from "@supabase/supabase-js";

export type OperatorAccess = {
  // Whether the admin allowed the user to use the key of the operator. Throws on failure.
  isApproved(userId: string): Promise<boolean>;
  // Setting happens through the server only: users cannot write this column.
  setApproved(userId: string, approved: boolean): Promise<void>;
};

// `admin` must be a client with the secret key. It never leaves the server.
export function createSupabaseOperatorAccess(admin: SupabaseClient): OperatorAccess {
  return {
    async isApproved(userId) {
      const { data, error } = await admin
        .from("profiles")
        .select("operator_key_approved")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw new Error(`Reading the approval failed: ${error.message}`);
      return data?.operator_key_approved === true;
    },

    async setApproved(userId, approved) {
      const { error } = await admin
        .from("profiles")
        .update({ operator_key_approved: approved })
        .eq("id", userId);
      if (error) throw new Error(`Saving the approval failed: ${error.message}`);
    },
  };
}
