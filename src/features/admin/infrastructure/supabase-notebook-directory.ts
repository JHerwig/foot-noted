import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { NotebookDirectory, NotebookOverview } from "../application/manage-notebooks";

const notebookSchema = z.object({ id: z.uuid() });
const sourceSchema = z.object({ notebook_id: z.uuid(), size_bytes: z.number() });
const exchangeSchema = z.object({ notebook_id: z.uuid(), created_at: z.string() });
const ownerSchema = z.object({ owner_id: z.uuid() });

// `admin` must be a client with the secret key. It never leaves the server. Only ids, counts,
// sizes and the date of the last question are read: no names, no files, no questions.
export function createSupabaseNotebookDirectory(admin: SupabaseClient): NotebookDirectory {
  async function rows<T>(
    table: string,
    columns: string,
    schema: z.ZodType<T>,
    notebookIds: string[],
    column: string,
  ): Promise<T[]> {
    const { data, error } = await admin.from(table).select(columns).in(column, notebookIds);
    if (error) throw new Error(`Reading ${table} failed: ${error.message}`);
    return z.array(schema).parse(data);
  }

  return {
    async listNotebooks(userId) {
      const { data, error } = await admin
        .from("notebooks")
        .select("id")
        .eq("owner_id", userId)
        .order("created_at", { ascending: true });
      if (error) throw new Error(`Reading notebooks failed: ${error.message}`);
      const notebooks = z.array(notebookSchema).parse(data);
      if (notebooks.length === 0) return [];

      const ids = notebooks.map((notebook) => notebook.id);
      const [sources, exchanges] = await Promise.all([
        rows("sources", "notebook_id, size_bytes", sourceSchema, ids, "notebook_id"),
        rows("chat_exchanges", "notebook_id, created_at", exchangeSchema, ids, "notebook_id"),
      ]);
      const latest = new Map<string, Date>();
      for (const exchange of exchanges) {
        const at = new Date(exchange.created_at);
        const known = latest.get(exchange.notebook_id);
        if (!known || at > known) latest.set(exchange.notebook_id, at);
      }

      return notebooks.map((notebook, index): NotebookOverview => {
        const own = sources.filter((source) => source.notebook_id === notebook.id);
        return {
          id: notebook.id,
          number: index + 1,
          sourceCount: own.length,
          storageBytes: own.reduce((sum, source) => sum + source.size_bytes, 0),
          lastQuestionAt: latest.get(notebook.id) ?? null,
        };
      });
    },

    async notebookOwner(notebookId) {
      const { data, error } = await admin
        .from("notebooks")
        .select("owner_id")
        .eq("id", notebookId)
        .maybeSingle();
      if (error) throw new Error(`Reading the owner of a notebook failed: ${error.message}`);
      return data ? ownerSchema.parse(data).owner_id : null;
    },

    async removeNotebook(notebookId) {
      const { error } = await admin.from("notebooks").delete().eq("id", notebookId);
      if (error) throw new Error(`Deleting the notebook failed: ${error.message}`);
    },
  };
}
