import type { SupabaseClient } from "@supabase/supabase-js";
import type { SourceDownloader } from "../application/process-source";

const BUCKET = "sources";
const OBJECT_NOT_FOUND = "not found";

// `admin` must be a client with the secret key. It never leaves the server.
export function createSupabaseSourceDownloader(admin: SupabaseClient): SourceDownloader {
  return {
    async download(path) {
      const { data, error } = await admin.storage.from(BUCKET).download(path);
      if (error) {
        if (error.message.toLowerCase().includes(OBJECT_NOT_FOUND)) return null;
        throw new Error(`Downloading a source failed: ${error.message}`);
      }
      return new Uint8Array(await data.arrayBuffer());
    },
  };
}
