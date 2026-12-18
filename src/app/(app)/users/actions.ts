"use server";

import { revalidatePath } from "next/cache";
import {
  deleteUser,
  setOperatorKeyApproval,
  setProtection,
  type ChangeResult,
} from "@/features/admin";
import { ROUTES } from "@/shared/config/routes";
import type { ConfirmDeleteState } from "@/shared/ui/confirm-delete-dialog";
import { protectAdminArea } from "../../_lib/session";
import { getUserDirectory } from "../../_lib/users";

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
  const result = await deleteUser(admin, userId, getUserDirectory());
  if (result.status === "done") {
    revalidatePath(ROUTES.users);
    return { done: true };
  }
  return { formError: DELETE_MESSAGES[result.status] };
}
