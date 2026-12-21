"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { changePassword, deleteAccount, updateEmail, type ProfileFormState } from "@/features/auth";
import {
  changeAccessScope,
  setAccessActive,
  setAccessOrder,
  type Access,
  type AccessScope,
  type SharedAccess,
} from "@/features/access";
import { removeApiKey, saveApiKey, type ApiKeyFormState } from "@/features/keys";
import { listUserFiles, removeFiles } from "@/features/sources";
import { ROUTES } from "@/shared/config/routes";
import { getAccountRemovalGateway } from "../../_lib/accounts";
import { getAccessSettingsAsUser, getPlanDeps } from "../../_lib/access";
import { getKeyDeps } from "../../_lib/keys";
import { getNotebookFileServices } from "../../_lib/sources";
import {
  getCredentialGateway,
  getPasswordAuthenticator,
  getSessionGateway,
  getProfileGateway,
  getUserGateway,
  protectPrivateArea,
} from "../../_lib/session";

const PROTECTED_MESSAGE = "Dieses Konto ist geschützt. Diese Änderung ist nicht möglich.";
const UNAVAILABLE_MESSAGE =
  "Das hat gerade nicht geklappt. Bitte versuche es in einem Moment erneut.";

export async function updateEmailAction(
  _previous: ProfileFormState<"email">,
  formData: FormData,
): Promise<ProfileFormState<"email">> {
  await protectPrivateArea();
  const result = await updateEmail(
    { email: formData.get("email") },
    { profile: await getProfileGateway() },
  );

  switch (result.status) {
    case "updated":
      return { notice: "Die E-Mail-Adresse ist gespeichert." };
    case "invalid-input":
      return { fieldErrors: result.fieldErrors };
    case "protected":
      return { formError: PROTECTED_MESSAGE };
    case "unavailable":
      return { formError: UNAVAILABLE_MESSAGE };
  }
}

export async function changePasswordAction(
  _previous: ProfileFormState<"currentPassword" | "newPassword">,
  formData: FormData,
): Promise<ProfileFormState<"currentPassword" | "newPassword">> {
  await protectPrivateArea();
  const result = await changePassword(
    {
      currentPassword: formData.get("currentPassword"),
      newPassword: formData.get("newPassword"),
    },
    {
      profile: await getProfileGateway(),
      users: await getUserGateway(),
      authenticator: await getPasswordAuthenticator(),
      credentials: await getCredentialGateway(),
    },
  );

  switch (result.status) {
    case "changed":
      return { notice: "Dein Passwort ist geändert." };
    case "invalid-input":
      return { fieldErrors: result.fieldErrors };
    case "protected":
      return { formError: PROTECTED_MESSAGE };
    case "unavailable":
      return { formError: UNAVAILABLE_MESSAGE };
  }
}

export async function deleteAccountAction(): Promise<{ formError?: string }> {
  const user = await protectPrivateArea();
  // The files are listed first: once the account is gone, nothing says where they were.
  const { lister, remover } = getNotebookFileServices();
  const files = await listUserFiles(user.id, { files: lister });
  if (files.status === "unavailable") return { formError: UNAVAILABLE_MESSAGE };

  const result = await deleteAccount({
    users: await getUserGateway(),
    profile: await getProfileGateway(),
    accounts: getAccountRemovalGateway(),
    session: await getSessionGateway(),
  });

  switch (result.status) {
    case "deleted":
      // Files that could not be removed are not reachable through the app any more.
      await removeFiles(files.paths, remover);
      redirect(ROUTES.login);
    case "not-allowed":
      return { formError: "Dieses Konto kann nicht gelöscht werden." };
    case "unavailable":
      return { formError: UNAVAILABLE_MESSAGE };
  }
}

const KEY_MESSAGES = {
  invalid: "Das ist kein gültiger Claude-API-Key. Er beginnt mit „sk-ant-“.",
  rejected:
    "Der Anbieter hat diesen Key abgelehnt. Prüfe, ob du ihn vollständig und richtig kopiert hast.",
  unverifiable:
    "Der Key konnte gerade nicht beim Anbieter geprüft werden und wurde deshalb nicht gespeichert. Bitte versuche es in einem Moment noch einmal.",
  "not-configured": "Das Speichern von Keys ist auf diesem Server nicht eingerichtet.",
  unavailable: "Der Key konnte gerade nicht gespeichert werden. Bitte versuche es noch einmal.",
} as const;
const KEY_REMOVE_FAILED =
  "Der Key konnte gerade nicht gelöscht werden. Bitte versuche es noch einmal.";

export async function saveClaudeKeyAction(
  _previous: ApiKeyFormState,
  formData: FormData,
): Promise<ApiKeyFormState> {
  const user = await protectPrivateArea();
  const input = formData.get("apiKey");
  if (typeof input !== "string") return { error: KEY_MESSAGES.invalid };

  const result = await saveApiKey(user.id, "claude", input, getKeyDeps());
  if (result.status !== "saved") return { error: KEY_MESSAGES[result.status] };

  revalidatePath(ROUTES.profile);
  return { notice: "Key gespeichert.", saved: Date.now() };
}

export async function removeClaudeKeyAction(): Promise<ApiKeyFormState> {
  const user = await protectPrivateArea();
  const result = await removeApiKey(user.id, "claude", getKeyDeps());
  if (result.status === "unavailable") return { error: KEY_REMOVE_FAILED };

  revalidatePath(ROUTES.profile);
  return { notice: "Key gelöscht." };
}

export async function toggleAccessAction(
  access: Access,
  active: boolean,
): Promise<{ error?: string }> {
  const user = await protectPrivateArea();
  const result = await setAccessActive(user.id, access, active, getPlanDeps());
  if (result !== "saved") return { error: UNAVAILABLE_MESSAGE };

  revalidatePath(ROUTES.profile);
  return {};
}

export async function reorderAccessesAction(order: Access[]): Promise<{ error?: string }> {
  const user = await protectPrivateArea();
  const result = await setAccessOrder(user.id, order, getPlanDeps());
  if (result !== "saved") return { error: UNAVAILABLE_MESSAGE };

  revalidatePath(ROUTES.profile);
  return {};
}

export async function changeAccessScopeAction(
  access: SharedAccess,
  scope: AccessScope,
): Promise<{ error?: string }> {
  const user = await protectPrivateArea();
  const result = await changeAccessScope(user, access, scope, await getAccessSettingsAsUser());
  if (result !== "changed") return { error: UNAVAILABLE_MESSAGE };

  revalidatePath(ROUTES.profile);
  return {};
}
