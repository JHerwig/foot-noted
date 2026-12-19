import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { SourceRecord, SourceRepository } from "../application/upload-source";

const QUOTA_EXCEEDED_CODE = "P0001";
const NOTEBOOK_NOT_FOUND_CODE = "P0002";

const createdSchema = z.tuple([z.object({ source_id: z.uuid(), source_path: z.string() })]);

const usedBytesSchema = z.coerce.number().int().min(0);

const recordSchema = z.object({
  id: z.uuid(),
  notebook_id: z.uuid(),
  name: z.string(),
  status: z.enum(["uploading", "processing", "ready", "failed"]),
  size_bytes: z.number(),
  storage_path: z.string(),
});

// `admin` must be a client with the secret key. It never leaves the server, and every method
// is only called after the caller has been authorized.
export function createSupabaseSourceRepository(admin: SupabaseClient): SourceRepository {
  return {
    async createWithinQuota({ ownerId, notebookId, name, sizeBytes }, maxBytes) {
      const { data, error } = await admin.rpc("create_source_within_quota", {
        p_owner_id: ownerId,
        p_notebook_id: notebookId,
        p_name: name,
        p_size_bytes: sizeBytes,
        p_max_bytes: maxBytes,
      });
      if (error?.code === QUOTA_EXCEEDED_CODE) return { status: "quota-exceeded" };
      if (error?.code === NOTEBOOK_NOT_FOUND_CODE) return { status: "notebook-not-found" };
      if (error) throw new Error(`Creating a source failed: ${error.message}`);

      const [created] = createdSchema.parse(data);
      return { status: "created", id: created.source_id, storagePath: created.source_path };
    },

    async usedBytes(ownerId) {
      const { data, error } = await admin.rpc("storage_used_bytes", { p_owner_id: ownerId });
      if (error) throw new Error(`Reading the used storage failed: ${error.message}`);
      return usedBytesSchema.parse(data);
    },

    async findOwned(sourceId, ownerId): Promise<SourceRecord | null> {
      const { data, error } = await admin
        .from("sources")
        .select(
          "id, notebook_id, name, status, size_bytes, storage_path, notebooks!inner(owner_id)",
        )
        .eq("id", sourceId)
        .eq("notebooks.owner_id", ownerId)
        .maybeSingle();
      if (error) throw new Error(`Reading a source failed: ${error.message}`);
      if (!data) return null;

      const row = recordSchema.parse(data);
      return {
        id: row.id,
        notebookId: row.notebook_id,
        name: row.name,
        status: row.status,
        sizeBytes: row.size_bytes,
        storagePath: row.storage_path,
      };
    },

    async markProcessing(sourceId) {
      const { error } = await admin
        .from("sources")
        .update({ status: "processing" })
        .eq("id", sourceId)
        .eq("status", "uploading");
      if (error) throw new Error(`Updating a source failed: ${error.message}`);
    },

    async remove(sourceId) {
      const { error } = await admin.from("sources").delete().eq("id", sourceId);
      if (error) throw new Error(`Deleting a source failed: ${error.message}`);
    },
  };
}
