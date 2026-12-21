import "server-only";
import type { CurrentUser } from "@/features/auth";
import {
  actingOwnerForNotebook,
  actingOwnerForSource,
  createSupabaseDemoCopyStore,
  createSupabaseDemoUpdater,
  createSupabaseNotebookOwnerLookup,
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

// Whose notebook an access of this user acts on: the owner of the shared demo for an admin, the
// user himself otherwise. Every write checks the notebook against this owner (#259).
export function ownerOfNotebook(user: Pick<CurrentUser, "id" | "role">, notebookId: string) {
  return actingOwnerForNotebook(user, notebookId, {
    owners: createSupabaseNotebookOwnerLookup(getAdminClient()),
  });
}

export function ownerOfSource(user: Pick<CurrentUser, "id" | "role">, sourceId: string) {
  return actingOwnerForSource(user, sourceId, {
    owners: createSupabaseNotebookOwnerLookup(getAdminClient()),
  });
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
