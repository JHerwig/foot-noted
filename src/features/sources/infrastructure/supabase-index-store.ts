import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { IndexStore } from "../application/index-source";

const pagesSchema = z.array(z.object({ page_number: z.number(), text: z.string() }));

// `admin` must be a client with the secret key. It never leaves the server.
export function createSupabaseIndexStore(admin: SupabaseClient): IndexStore {
  return {
    async readPages(sourceId) {
      const { data, error } = await admin
        .from("source_pages")
        .select("page_number, text")
        .eq("source_id", sourceId)
        .order("page_number");
      if (error) throw new Error(`Reading the pages failed: ${error.message}`);
      return pagesSchema
        .parse(data)
        .map((page) => ({ pageNumber: page.page_number, text: page.text }));
    },

    async saveChunks(sourceId, language, chunks) {
      const { error } = await admin.rpc("save_source_chunks", {
        p_source_id: sourceId,
        p_language: language,
        p_chunks: chunks,
      });
      if (error) throw new Error(`Saving the chunks failed: ${error.message}`);
    },
  };
}
