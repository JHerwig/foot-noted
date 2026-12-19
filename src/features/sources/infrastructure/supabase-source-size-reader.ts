import { z } from "zod";
import { createSessionClient, type SupabaseSessionConfig } from "@/features/auth";
import type { SourceSizeReader } from "../application/source-sizes";

const rowSchema = z.object({
  id: z.uuid(),
  notebook_id: z.uuid(),
  size_bytes: z.number().int().min(0),
});

// Acts as the signed-in user: RLS shows only the sources of their notebooks (ADR 0006).
export function createSupabaseSourceSizeReader(config: SupabaseSessionConfig): SourceSizeReader {
  const supabase = createSessionClient(config);

  return {
    async list(notebookId) {
      const query = supabase.from("sources").select("id, notebook_id, size_bytes");
      const { data, error } = await (notebookId ? query.eq("notebook_id", notebookId) : query);
      if (error) throw new Error(`Reading source sizes failed: ${error.message}`);
      return data.map((row) => {
        const parsed = rowSchema.parse(row);
        return { id: parsed.id, notebookId: parsed.notebook_id, sizeBytes: parsed.size_bytes };
      });
    },
  };
}
