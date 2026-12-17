import { z } from "zod";
import { createSessionClient, type SupabaseSessionConfig } from "@/features/auth";
import type { SourceSearcher } from "../application/search-notebook";

const rowsSchema = z.array(
  z.object({
    page_number: z.number(),
    chunk_index: z.number(),
    text: z.string(),
    rank: z.number(),
  }),
);

// Acts as the signed-in user: RLS limits the search to the chunks of their own sources.
export function createSupabaseSourceSearcher(config: SupabaseSessionConfig): SourceSearcher {
  const supabase = createSessionClient(config);

  return {
    async search(sourceId, query, limit) {
      const { data, error } = await supabase.rpc("search_chunks_of_source", {
        p_source_id: sourceId,
        p_query: query,
        p_limit: limit,
      });
      if (error) throw new Error(`Searching a source failed: ${error.message}`);
      return rowsSchema.parse(data).map((row) => ({
        pageNumber: row.page_number,
        chunkIndex: row.chunk_index,
        text: row.text,
        rank: row.rank,
      }));
    },
  };
}
