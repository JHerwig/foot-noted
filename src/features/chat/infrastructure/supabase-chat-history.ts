import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createSessionClient, type SupabaseSessionConfig } from "@/features/auth";
import { storedResultSchema, type HistoryReader, type HistoryWriter } from "../application/history";

const rowsSchema = z.array(z.object({ id: z.uuid(), question: z.string(), result: z.unknown() }));

// Acts as the signed-in user: RLS shows only the history of their notebooks (ADR 0006). Rows
// that no longer fit the stored shape, e.g. after a change of the format, are left out.
export function createSupabaseHistoryReader(config: SupabaseSessionConfig): HistoryReader {
  const supabase = createSessionClient(config);

  return {
    async list(notebookId) {
      const { data, error } = await supabase
        .from("chat_exchanges")
        .select("id, question, result")
        .eq("notebook_id", notebookId)
        .order("created_at", { ascending: true });
      if (error) throw new Error(`Reading the history failed: ${error.message}`);

      return rowsSchema.parse(data).flatMap((row) => {
        const result = storedResultSchema.safeParse(row.result);
        return result.success ? [{ id: row.id, question: row.question, result: result.data }] : [];
      });
    },
  };
}

// `admin` must be a client with the secret key. It never leaves the server, and every method
// first checks that the notebook belongs to `ownerId`.
export function createSupabaseHistoryWriter(admin: SupabaseClient): HistoryWriter {
  async function assertOwner(notebookId: string, ownerId: string) {
    const { data, error } = await admin
      .from("notebooks")
      .select("id")
      .eq("id", notebookId)
      .eq("owner_id", ownerId)
      .maybeSingle();
    if (error) throw new Error(`Reading a notebook failed: ${error.message}`);
    if (!data) throw new Error("The notebook does not belong to this user");
  }

  return {
    async append(notebookId, ownerId, question, result) {
      await assertOwner(notebookId, ownerId);
      const { data, error } = await admin
        .from("chat_exchanges")
        .insert({ notebook_id: notebookId, question, result })
        .select("id")
        .single();
      if (error) throw new Error(`Saving the history failed: ${error.message}`);
      return data.id;
    },

    async replace(exchangeId, notebookId, ownerId, result) {
      await assertOwner(notebookId, ownerId);
      const { error } = await admin
        .from("chat_exchanges")
        .update({ result })
        .eq("id", exchangeId)
        .eq("notebook_id", notebookId);
      if (error) throw new Error(`Updating the history failed: ${error.message}`);
    },

    async clear(notebookId, ownerId) {
      await assertOwner(notebookId, ownerId);
      const { error } = await admin.from("chat_exchanges").delete().eq("notebook_id", notebookId);
      if (error) throw new Error(`Clearing the history failed: ${error.message}`);
    },
  };
}
