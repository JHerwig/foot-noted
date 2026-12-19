"use server";

import { redirect } from "next/navigation";
import { authenticate, type AuthFormState } from "@/features/auth";
import { ROUTES } from "@/shared/config/routes";
import { getPasswordAuthenticator } from "../_lib/session";

const INVALID_CREDENTIALS_MESSAGE = "Benutzername oder Passwort stimmt nicht.";
const UNAVAILABLE_MESSAGE =
  "Die Anmeldung ist gerade nicht möglich. Bitte versuche es in einem Moment erneut.";

export async function loginAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const username = formData.get("username");
  const result = await authenticate(
    { username, password: formData.get("password") },
    { authenticator: await getPasswordAuthenticator() },
  );
  const keptUsername = typeof username === "string" ? username : "";

  switch (result.status) {
    case "signed-in":
      redirect(ROUTES.notebooks);
    case "invalid-input":
      return { fieldErrors: result.fieldErrors, username: keptUsername };
    case "invalid-credentials":
      return { formError: INVALID_CREDENTIALS_MESSAGE, username: keptUsername };
    case "unavailable":
      return { formError: UNAVAILABLE_MESSAGE, username: keptUsername };
  }
}
