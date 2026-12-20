import { z } from "zod";
import { createSessionClient, type SupabaseSessionConfig } from "@/features/auth";
import type { NotebookSourceLister } from "../application/search-notebook";

const rowsSchema = z.array(
  z.object({
    id: z.uuid(),
    name: z.string(),
    status: z.enum(["uploading", "processing", "ready", "failed"]),
  }),
);

// Acts as the signed-in user: RLS shows only the sources of their notebooks (ADR 0006).
export function createSupabaseNotebookSources(config: SupabaseSessionConfig): NotebookSourceLister {
  const supabase = createSessionClient(config);

  return {
    async list(notebookId) {
      const { data, error } = await supabase
        .from("sources")
        .select("id, name, status")
        .eq("notebook_id", notebookId)
        .order("created_at", { ascending: true });
      if (error) throw new Error(`Listing the sources failed: ${error.message}`);
      return rowsSchema.parse(data);
    },
  };
}
