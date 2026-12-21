import { createSessionClient, type SupabaseSessionConfig } from "@/features/auth";
import type { DemoUpdater } from "../application/rename-notebook-demo";

const INSUFFICIENT_PRIVILEGE = "42501";
const NOT_FOUND = "P0002";
const COPY_CANNOT_BE_DEMO = "P0003";
const DEMO_EXISTS = "P0004";

// Acts as the signed-in user. The database function judges the role and the ownership (ADR 0006).
export function createSupabaseDemoUpdater(config: SupabaseSessionConfig): DemoUpdater {
  const supabase = createSessionClient(config);

  return {
    async update({ notebookId, name, shared, replace }) {
      const { error } = await supabase.rpc("update_notebook_demo", {
        p_notebook_id: notebookId,
        p_name: name,
        p_shared: shared,
        p_replace: replace,
      });
      if (!error) return "updated";
      if (error.code === NOT_FOUND) return "not-found";
      if (error.code === INSUFFICIENT_PRIVILEGE) return "forbidden";
      if (error.code === COPY_CANNOT_BE_DEMO) return "copy";
      if (error.code === DEMO_EXISTS) return "demo-exists";
      throw new Error(`Updating the demo failed: ${error.message}`);
    },
  };
}
