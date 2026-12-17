import type { SupabaseClient } from "@supabase/supabase-js";
import type { SourceStorage } from "../application/upload-source";

const BUCKET = "sources";
const HEAD_BYTES = 8;
const INSPECT_URL_SECONDS = 60;
const HTTP_PARTIAL_CONTENT = 206;
const HTTP_OK = 200;

// Reads only the beginning of the object. The total size comes from Content-Range, so the whole
// file never has to be downloaded to check it.
function totalSize(response: Response, head: Uint8Array): number {
  const range = /\/(\d+)$/.exec(response.headers.get("content-range") ?? "");
  return range?.[1] ? Number(range[1]) : head.length;
}

// `admin` must be a client with the secret key. It never leaves the server.
export function createSupabaseSourceStorage(admin: SupabaseClient): SourceStorage {
  const bucket = admin.storage.from(BUCKET);

  return {
    async createSignedUpload(path) {
      const { data, error } = await bucket.createSignedUploadUrl(path);
      if (error) throw new Error(`Creating an upload URL failed: ${error.message}`);
      return { uploadUrl: data.signedUrl };
    },

    async inspect(path) {
      const { data, error } = await bucket.createSignedUrl(path, INSPECT_URL_SECONDS);
      if (error) return null;

      const response = await fetch(data.signedUrl, {
        headers: { range: `bytes=0-${HEAD_BYTES - 1}` },
      });
      if (response.status !== HTTP_PARTIAL_CONTENT && response.status !== HTTP_OK) return null;

      const head = new Uint8Array(await response.arrayBuffer()).slice(0, HEAD_BYTES);
      return { sizeBytes: totalSize(response, head), head };
    },

    async remove(path) {
      const { error } = await bucket.remove([path]);
      if (error) throw new Error(`Removing a file failed: ${error.message}`);
    },
  };
}
