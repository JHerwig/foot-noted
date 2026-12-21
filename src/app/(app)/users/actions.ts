"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseTokenPool, parsePoolSettings } from "@/features/chat";
import {
  deleteUser,
  deleteUserNotebook,
  listUserNotebooks,
  setOperatorKeyApproval,
  setProtection,
  type ChangeResult,
  type DeleteNotebookResult,
  type ListNotebooksResult,
  type PoolFormState,
} from "@/features/admin";
import { listNotebookFiles, listUserFiles, removeFiles } from "@/features/sources";
import { ROUTES } from "@/shared/config/routes";
import type { ConfirmDeleteState } from "@/shared/ui/confirm-delete-dialog";
import { protectAdminArea } from "../../_lib/session";
import { getNotebookFileServices } from "../../_lib/sources";
import { getAdminClient } from "../../_lib/supabase-admin";
import { getNotebookDirectory, getUserDirectory } from "../../_lib/users";

const DELETE_MESSAGES: Record<Exclude<ChangeResult["status"], "done">, string> = {
  forbidden: "Dafür fehlt die Berechtigung.",
  "not-found": "Diesen User gibt es nicht mehr.",
  "not-allowed": "Admins und geschützte User können nicht gelöscht werden.",
  unavailable: "Der User konnte gerade nicht gelöscht werden. Bitte versuche es noch einmal.",
};

// The role comes from the session of this request, never from the client.
export async function setApprovalAction(userId: string, approved: boolean): Promise<void> {
  const admin = await protectAdminArea();
  await setOperatorKeyApproval(admin, userId, approved, getUserDirectory());
  revalidatePath(ROUTES.users);
}

export async function setProtectionAction(userId: string, isProtected: boolean): Promise<void> {
  const admin = await protectAdminArea();
  await setProtection(admin, userId, isProtected, getUserDirectory());
  revalidatePath(ROUTES.users);
}

export async function deleteUserAction(userId: string): Promise<ConfirmDeleteState> {
  const admin = await protectAdminArea();
  // The files are listed first: once the user is gone, nothing says where they were.
  const { lister, remover } = getNotebookFileServices();
  const files = await listUserFiles(userId, { files: lister });
  if (files.status === "unavailable") return { formError: DELETE_MESSAGES.unavailable };

  const result = await deleteUser(admin, userId, getUserDirectory());
  if (result.status === "done") {
    // Files that could not be removed are not reachable through the app any more.
    await removeFiles(files.paths, remover);
    revalidatePath(ROUTES.users);
    return { done: true };
  }
  return { formError: DELETE_MESSAGES[result.status] };
}

const NOTEBOOK_DELETE_MESSAGES: Record<Exclude<DeleteNotebookResult["status"], "done">, string> = {
  forbidden: "Dafür fehlt die Berechtigung.",
  "not-found": "Dieses Notebook gibt es nicht mehr.",
  "not-allowed": "Notebooks von Admins und das geteilte Demo können nicht gelöscht werden.",
  unavailable: "Das Notebook konnte gerade nicht gelöscht werden. Bitte versuche es noch einmal.",
};

export async function loadUserNotebooksAction(userId: string): Promise<ListNotebooksResult> {
  const admin = await protectAdminArea();
  return listUserNotebooks(admin, userId, {
    users: getUserDirectory(),
    directory: getNotebookDirectory(),
  });
}

export async function deleteUserNotebookAction(notebookId: string): Promise<ConfirmDeleteState> {
  const admin = await protectAdminArea();
  const { lister, remover } = getNotebookFileServices();
  const result = await deleteUserNotebook(admin, notebookId, {
    users: getUserDirectory(),
    directory: getNotebookDirectory(),
    cleanup: {
      async filesOf(id, ownerId) {
        const files = await listNotebookFiles(id, { ownerId, files: lister });
        if (files.status === "unavailable") throw new Error("Listing the files failed");
        return files.paths;
      },
      async removeFiles(paths) {
        await removeFiles(paths, remover);
      },
    },
  });
  if (result.status === "done") {
    revalidatePath(ROUTES.users);
    return { done: true };
  }
  return { formError: NOTEBOOK_DELETE_MESSAGES[result.status] };
}

const POOL_SAVE_FAILED =
  "Das Kontingent konnte gerade nicht gespeichert werden. Bitte versuche es noch einmal.";

export async function savePoolAction(
  _previous: PoolFormState,
  formData: FormData,
): Promise<PoolFormState> {
  await protectAdminArea();
  const parsed = parsePoolSettings({
    tokenLimit: formData.get("tokenLimit"),
    windowHours: formData.get("windowHours"),
  });
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors };

  try {
    await createSupabaseTokenPool(getAdminClient()).configure(parsed.settings);
  } catch {
    return { formError: POOL_SAVE_FAILED };
  }
  revalidatePath(ROUTES.users);
  return { notice: "Kontingent gespeichert." };
}
