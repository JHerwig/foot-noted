import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProcessingStore } from "../application/process-source";

// `admin` must be a client with the secret key. It never leaves the server.
export function createSupabaseProcessingStore(admin: SupabaseClient): ProcessingStore {
  return {
    async saveExtracted(sourceId, extracted) {
      const { error } = await admin.rpc("save_extracted_source", {
        p_source_id: sourceId,
        p_page_count: extracted.pageCount,
        p_pages: extracted.pages,
        p_original_date: extracted.originalDate?.date.toISOString() ?? null,
        p_original_date_origin: extracted.originalDate?.origin ?? null,
      });
      if (error) throw new Error(`Saving the extracted text failed: ${error.message}`);
    },

    async markFailed(sourceId, reason) {
      const { error } = await admin
        .from("sources")
        .update({ status: "failed", failure_reason: reason })
        .eq("id", sourceId)
        .eq("status", "processing");
      if (error) throw new Error(`Marking a source as failed failed: ${error.message}`);
    },
  };
}
