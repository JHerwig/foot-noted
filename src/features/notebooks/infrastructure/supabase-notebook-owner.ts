import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { NotebookOwnerLookup, OwnedNotebook } from "../application/acting-owner";

const idSchema = z.uuid();
const notebookSchema = z.object({
  owner_id: z.uuid(),
  demo_kind: z.enum(["shared", "copy"]).nullable(),
});
const sourceSchema = z.object({ notebooks: notebookSchema });

function toOwned(row: z.infer<typeof notebookSchema>): OwnedNotebook {
  return { ownerId: row.owner_id, ...(row.demo_kind && { demoKind: row.demo_kind }) };
}

// `admin` must be a client with the secret key. It never leaves the server. It reads who owns a
// notebook, which the signed-in user may not be allowed to see.
export function createSupabaseNotebookOwnerLookup(admin: SupabaseClient): NotebookOwnerLookup {
  return {
    async ofNotebook(notebookId) {
      if (!idSchema.safeParse(notebookId).success) return null;
      const { data, error } = await admin
        .from("notebooks")
        .select("owner_id, demo_kind")
        .eq("id", notebookId)
        .maybeSingle();
      if (error) throw new Error(`Looking up a notebook failed: ${error.message}`);
      return data ? toOwned(notebookSchema.parse(data)) : null;
    },

    async ofSource(sourceId) {
      if (!idSchema.safeParse(sourceId).success) return null;
      const { data, error } = await admin
        .from("sources")
        .select("notebooks!inner(owner_id, demo_kind)")
        .eq("id", sourceId)
        .maybeSingle();
      if (error) throw new Error(`Looking up a source failed: ${error.message}`);
      return data ? toOwned(sourceSchema.parse(data).notebooks) : null;
    },
  };
}
