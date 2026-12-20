import { z } from "zod";
import { createSessionClient, type SupabaseSessionConfig } from "@/features/auth";
import type { Notebook, NotebookRepository } from "../application/notebooks";
import type { NotebookRemover } from "../application/delete-notebook";
import type { NotebookRenamer } from "../application/rename-notebook";

// The embedded counts cover the sources in every status and the stored questions, one row each.
// RLS limits them to the user's own sources and history.
const NOTEBOOK_COLUMNS = "id, name, demo_kind, sources(count), chat_exchanges(count)";

const countSchema = z.tuple([z.object({ count: z.number().int().min(0) })]);

const rowSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  demo_kind: z.enum(["shared", "copy"]).nullable(),
  sources: countSchema,
  chat_exchanges: countSchema,
});

function toNotebook(row: unknown): Notebook {
  const { id, name, demo_kind, sources, chat_exchanges } = rowSchema.parse(row);
  return {
    id,
    name,
    sourceCount: sources[0].count,
    questionCount: chat_exchanges[0].count,
    ...(demo_kind && { demoKind: demo_kind }),
  };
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
        .select(NOTEBOOK_COLUMNS)
        .order("created_at", { ascending: false });
      if (error) throw new Error(`Listing notebooks failed: ${error.message}`);
      return data.map(toNotebook);
    },

    async create(name) {
      const { data, error } = await supabase
        .from("notebooks")
        .insert({ name })
        .select(NOTEBOOK_COLUMNS)
        .single();
      if (error) throw new Error(`Creating a notebook failed: ${error.message}`);
      return toNotebook(data);
    },

    async rename(id, name) {
      const { data, error } = await supabase
        .from("notebooks")
        .update({ name })
        .eq("id", id)
        .select(NOTEBOOK_COLUMNS)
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
        .select(NOTEBOOK_COLUMNS)
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(`Reading a notebook failed: ${error.message}`);
      return data ? toNotebook(data) : null;
    },
  };
}
