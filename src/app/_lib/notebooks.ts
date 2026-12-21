import "server-only";
import {
  createSupabaseDemoCopyStore,
  createSupabaseDemoUpdater,
  createSupabaseNotebookRepository,
  createSupabaseSharedDemoGateway,
} from "@/features/notebooks";
import { createSupabaseSourceFileCopier, megabytesToBytes } from "@/features/sources";
import { getUploadLimits } from "@/shared/config/server-env";
import { sessionConfig } from "./session";
import { getAdminClient } from "./supabase-admin";

export async function getNotebookRepository() {
  return createSupabaseNotebookRepository(await sessionConfig());
}

export async function getDemoUpdater() {
  return createSupabaseDemoUpdater(await sessionConfig());
}

export async function getSharedDemoGateway() {
  return createSupabaseSharedDemoGateway(await sessionConfig());
}

// Copying the demo writes rows and files of the user with the secret key, and is only called after
// `protectPrivateArea()`.
export function getDemoCopyContext() {
  const admin = getAdminClient();
  return {
    store: createSupabaseDemoCopyStore(
      admin,
      megabytesToBytes(getUploadLimits().MAX_USER_STORAGE_MB),
    ),
    files: createSupabaseSourceFileCopier(admin),
  };
}
