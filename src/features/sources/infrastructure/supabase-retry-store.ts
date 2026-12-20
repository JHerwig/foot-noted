import type { SupabaseClient } from "@supabase/supabase-js";
import type { RetryStore } from "../application/retry-source";

// `admin` must be a client with the secret key. It never leaves the server.
export function createSupabaseRetryStore(admin: SupabaseClient): RetryStore {
  return {
    async restartProcessing(sourceId) {
      const { data, error } = await admin
        .from("sources")
        .update({ status: "processing", failure_reason: null })
        .eq("id", sourceId)
        .eq("status", "failed")
        .select("id");
      if (error) throw new Error(`Restarting a source failed: ${error.message}`);
      return data.length > 0;
    },
  };
}
