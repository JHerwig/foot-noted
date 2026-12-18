"use server";

import { redirect } from "next/navigation";
import { login, type LoginFormState } from "@/features/auth";
import { ROUTES } from "@/shared/config/routes";
import { getPlaceholderCredentials } from "@/shared/config/server-env";
import { getSessionGateway } from "../_lib/session";

const UNAVAILABLE_MESSAGE =
  "Die Anmeldung ist gerade nicht möglich. Bitte versuche es in einem Moment erneut.";

export async function loginAction(
  _previous: LoginFormState,
  formData: FormData,
): Promise<LoginFormState> {
  const username = formData.get("username");
  const result = await login(
    { username, password: formData.get("password") },
    { gateway: await getSessionGateway(), placeholder: getPlaceholderCredentials() },
  );

  switch (result.status) {
    case "signed-in":
      redirect(ROUTES.notebooks);
    case "invalid-input":
      return {
        fieldErrors: result.fieldErrors,
        username: typeof username === "string" ? username : "",
      };
    case "unavailable":
      return { formError: UNAVAILABLE_MESSAGE };
  }
}
