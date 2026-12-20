import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { DemoCopyStore } from "../application/copy-shared-demo";

const DUPLICATE_KEY = "23505";
const INSUFFICIENT_PRIVILEGE = "42501";
const NOT_FOUND = "P0002";
const QUOTA_EXCEEDED = "P0001";

const copySchema = z.object({
  notebookId: z.uuid(),
  files: z.array(z.object({ from: z.string(), to: z.string() })),
});

// `admin` must be a client with the secret key. It never leaves the server. The function judges
// the user it gets as argument, so it is only called after the sign-in was checked.
export function createSupabaseDemoCopyStore(
  admin: SupabaseClient,
  maxUserStorageBytes: number,
): DemoCopyStore {
  return {
    async copyRows(userId) {
      const { data, error } = await admin.rpc("copy_shared_demo", {
        p_user_id: userId,
        p_max_bytes: maxUserStorageBytes,
      });
      if (error?.code === NOT_FOUND) return { status: "no-demo" };
      if (error?.code === DUPLICATE_KEY) return { status: "has-copy" };
      if (error?.code === INSUFFICIENT_PRIVILEGE) return { status: "forbidden" };
      if (error?.code === QUOTA_EXCEEDED) return { status: "quota-exceeded" };
      if (error) throw new Error(`Copying the demo failed: ${error.message}`);
      return { status: "copied", ...copySchema.parse(data) };
    },

    async discard(notebookId, userId) {
      const { error } = await admin
        .from("notebooks")
        .delete()
        .eq("id", notebookId)
        .eq("owner_id", userId);
      if (error) throw new Error(`Removing a notebook failed: ${error.message}`);
    },
  };
}
