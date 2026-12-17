import { z } from "zod";
import { createSessionClient, type SupabaseSessionConfig } from "@/features/auth";
import type { SourceReader, SourceSummary } from "../application/list-sources";

const rowSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  status: z.enum(["uploading", "processing", "ready", "failed"]),
  page_count: z.number().nullable(),
  failure_reason: z.string().nullable(),
  original_date: z.string().nullable(),
  original_date_origin: z.enum(["xmp", "info"]).nullable(),
  unreadable_pages: z.array(z.number()),
});

function toSummary(row: unknown): SourceSummary {
  const parsed = rowSchema.parse(row);
  return {
    id: parsed.id,
    name: parsed.name,
    status: parsed.status,
    pageCount: parsed.page_count,
    failureReason: parsed.failure_reason,
    originalDate: parsed.original_date ? new Date(parsed.original_date) : null,
    originalDateOrigin: parsed.original_date_origin,
    unreadablePages: parsed.unreadable_pages,
  };
}

// Acts as the signed-in user: RLS shows only the sources of their notebooks (ADR 0006).
export function createSupabaseSourceReader(config: SupabaseSessionConfig): SourceReader {
  const supabase = createSessionClient(config);

  return {
    async listByNotebook(notebookId) {
      const { data, error } = await supabase
        .from("sources")
        .select(
          "id, name, status, page_count, failure_reason, original_date, original_date_origin, unreadable_pages",
        )
        .eq("notebook_id", notebookId)
        .order("created_at", { ascending: true });
      if (error) throw new Error(`Listing sources failed: ${error.message}`);
      return data.map(toSummary);
    },
  };
}
