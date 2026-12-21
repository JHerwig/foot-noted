import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { FileRemover, NotebookFileLister } from "../application/notebook-files";
import type { UserFileLister } from "../application/user-files";

const BUCKET = "sources";
const pathsSchema = z.array(z.object({ storage_path: z.string() }));

// `admin` must be a client with the secret key. It never leaves the server.
export function createSupabaseNotebookFiles(
  admin: SupabaseClient,
): NotebookFileLister & UserFileLister {
  return {
    async listPaths(notebookId, ownerId) {
      const { data, error } = await admin
        .from("sources")
        .select("storage_path, notebooks!inner(owner_id)")
        .eq("notebook_id", notebookId)
        .eq("notebooks.owner_id", ownerId);
      if (error) throw new Error(`Listing the files of a notebook failed: ${error.message}`);
      return pathsSchema.parse(data).map((row) => row.storage_path);
    },

    async listPathsOfOwner(ownerId) {
      const { data, error } = await admin
        .from("sources")
        .select("storage_path, notebooks!inner(owner_id)")
        .eq("notebooks.owner_id", ownerId);
      if (error) throw new Error(`Listing the files of a user failed: ${error.message}`);
      return pathsSchema.parse(data).map((row) => row.storage_path);
    },
  };
}

export function createSupabaseFileRemover(admin: SupabaseClient): FileRemover {
  return {
    async removeAll(paths) {
      const { error } = await admin.storage.from(BUCKET).remove(paths);
      if (error) throw new Error(`Removing files failed: ${error.message}`);
    },
  };
}
