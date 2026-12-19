import { z } from "zod";
import { createSessionClient, type SupabaseSessionConfig } from "@/features/auth";
import type { Notebook, NotebookRepository } from "../application/notebooks";
import type { NotebookRemover } from "../application/delete-notebook";
import type { NotebookRenamer } from "../application/rename-notebook";

const rowSchema = z.object({ id: z.uuid(), name: z.string() });

// Sources and questions do not exist yet (M4, M5).
function toNotebook(row: unknown): Notebook {
  const { id, name } = rowSchema.parse(row);
  return { id, name, sourceCount: 0, questionCount: 0 };
}

// Acts as the signed-in user: RLS decides which rows exist for them (ADR 0006).
export function createSupabaseNotebookRepository(
  config: SupabaseSessionConfig,
): NotebookRepository & NotebookRenamer & NotebookRemover {
  const supabase = createSessionClient(config);

  return {
    async list() {
      const { data, error } = await supabase
        .from("notebooks")
        .select("id, name")
        .order("created_at", { ascending: false });
      if (error) throw new Error(`Listing notebooks failed: ${error.message}`);
      return data.map(toNotebook);
    },

    async create(name) {
      const { data, error } = await supabase
        .from("notebooks")
        .insert({ name })
        .select("id, name")
        .single();
      if (error) throw new Error(`Creating a notebook failed: ${error.message}`);
      return toNotebook(data);
    },

    async rename(id, name) {
      const { data, error } = await supabase
        .from("notebooks")
        .update({ name })
        .eq("id", id)
        .select("id, name")
        .maybeSingle();
      if (error) throw new Error(`Renaming a notebook failed: ${error.message}`);
      return data ? toNotebook(data) : null;
    },

    async remove(id) {
      const { data, error } = await supabase.from("notebooks").delete().eq("id", id).select("id");
      if (error) throw new Error(`Deleting a notebook failed: ${error.message}`);
      return data.length > 0;
    },

    async find(id) {
      const { data, error } = await supabase
        .from("notebooks")
        .select("id, name")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(`Reading a notebook failed: ${error.message}`);
      return data ? toNotebook(data) : null;
    },
  };
}
