import { z } from "zod";
import { createSessionClient, type SupabaseSessionConfig } from "@/features/auth";
import type { SharedDemoGateway } from "../application/shared-demo";

const DUPLICATE_KEY = "23505";
const INSUFFICIENT_PRIVILEGE = "42501";

// Acts as the signed-in user. The database functions judge the role (ADR 0006).
export function createSupabaseSharedDemoGateway(config: SupabaseSessionConfig): SharedDemoGateway {
  const supabase = createSessionClient(config);

  return {
    async exists() {
      const { data, error } = await supabase.rpc("shared_demo_exists");
      if (error) throw new Error(`Looking for the shared demo failed: ${error.message}`);
      return z.boolean().parse(data);
    },

    async create() {
      const { data, error } = await supabase.rpc("create_shared_demo");
      if (error?.code === DUPLICATE_KEY) return { status: "exists" };
      if (error?.code === INSUFFICIENT_PRIVILEGE) return { status: "forbidden" };
      if (error) throw new Error(`Creating the shared demo failed: ${error.message}`);
      return { status: "created", notebookId: z.uuid().parse(data) };
    },
  };
}
