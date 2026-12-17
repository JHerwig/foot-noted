import { z } from "zod";
import { createSessionClient, type SupabaseSessionConfig } from "@/features/auth";
import type { ChunkSearch } from "../application/search-sources";

const hitsSchema = z.array(
  z.object({
    source_id: z.uuid(),
    source_name: z.string(),
    page_number: z.number(),
    chunk_index: z.number(),
    text: z.string(),
    rank: z.number(),
  }),
);

// Acts as the signed-in user: RLS shows only the chunks of their own sources (ADR 0006).
export function createSupabaseChunkSearch(config: SupabaseSessionConfig): ChunkSearch {
  const supabase = createSessionClient(config);

  return {
    async search(notebookId, query, limit) {
      const { data, error } = await supabase.rpc("search_source_chunks", {
        p_notebook_id: notebookId,
        p_query: query,
        p_limit: limit,
      });
      if (error) throw new Error(`Searching the sources failed: ${error.message}`);
      return hitsSchema.parse(data).map((row) => ({
        sourceId: row.source_id,
        sourceName: row.source_name,
        pageNumber: row.page_number,
        chunkIndex: row.chunk_index,
        text: row.text,
        rank: row.rank,
      }));
    },
  };
}
