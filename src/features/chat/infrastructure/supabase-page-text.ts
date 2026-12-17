import { z } from "zod";
import { createSessionClient, type SupabaseSessionConfig } from "@/features/auth";
import type { PageTextReader } from "../application/answer-question";

const rowsSchema = z.array(
  z.object({ source_id: z.uuid(), page_number: z.number(), text: z.string() }),
);

// Acts as the signed-in user: RLS returns only pages of their own sources, so a citation of a
// source that is not theirs cannot be confirmed.
export function createSupabasePageTextReader(config: SupabaseSessionConfig): PageTextReader {
  const supabase = createSessionClient(config);

  return {
    async read(pages) {
      const sourceIds = [...new Set(pages.map((page) => page.sourceId))];
      const pageNumbers = [...new Set(pages.map((page) => page.pageNumber))];
      const wanted = new Set(pages.map((page) => `${page.sourceId}:${page.pageNumber}`));

      const { data, error } = await supabase
        .from("source_pages")
        .select("source_id, page_number, text")
        .in(
          "source_id",
          sourceIds.filter((id) => z.uuid().safeParse(id).success),
        )
        .in("page_number", pageNumbers);
      if (error) throw new Error(`Reading the pages failed: ${error.message}`);

      return rowsSchema
        .parse(data)
        .filter((row) => wanted.has(`${row.source_id}:${row.page_number}`))
        .map((row) => ({ sourceId: row.source_id, pageNumber: row.page_number, text: row.text }));
    },
  };
}
