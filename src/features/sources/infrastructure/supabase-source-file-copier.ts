import type { SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "sources";

// `admin` must be a client with the secret key. It never leaves the server.
export function createSupabaseSourceFileCopier(admin: SupabaseClient) {
  const bucket = admin.storage.from(BUCKET);

  return {
    // One after the other, so that a failure leaves the files copied so far in a known order.
    async copy(pairs: { from: string; to: string }[]) {
      for (const { from, to } of pairs) {
        const { error } = await bucket.copy(from, to);
        if (error) throw new Error(`Copying a file failed: ${error.message}`);
      }
    },

    async removeAll(paths: string[]) {
      if (paths.length === 0) return;
      const { error } = await bucket.remove(paths);
      if (error) throw new Error(`Removing files failed: ${error.message}`);
    },
  };
}
