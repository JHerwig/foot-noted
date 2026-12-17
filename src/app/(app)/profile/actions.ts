"use server";

import { redirect } from "next/navigation";
import { changePassword, deleteAccount, updateEmail, type ProfileFormState } from "@/features/auth";
import { ROUTES } from "@/shared/config/routes";
import { getAccountRemovalGateway } from "../../_lib/accounts";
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
  await protectPrivateArea();
  const result = await deleteAccount({
    users: await getUserGateway(),
    profile: await getProfileGateway(),
    accounts: getAccountRemovalGateway(),
    session: await getSessionGateway(),
  });

  switch (result.status) {
    case "deleted":
      redirect(ROUTES.login);
    case "not-allowed":
      return { formError: "Dieses Konto kann nicht gelöscht werden." };
    case "unavailable":
      return { formError: UNAVAILABLE_MESSAGE };
  }
}
