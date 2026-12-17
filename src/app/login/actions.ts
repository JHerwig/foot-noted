"use server";

import { redirect } from "next/navigation";
import {
  authenticate,
  checkLoginAttempt,
  rateLimitMessage,
  type AuthFormState,
} from "@/features/auth";
import { ROUTES } from "@/shared/config/routes";
import { getClientIp, getRateLimitDeps } from "../_lib/rate-limit";
import { getPasswordAuthenticator } from "../_lib/session";

const INVALID_CREDENTIALS_MESSAGE = "Benutzername oder Passwort stimmt nicht.";
const UNAVAILABLE_MESSAGE =
  "Die Anmeldung ist gerade nicht möglich. Bitte versuche es in einem Moment erneut.";

export async function loginAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const username = formData.get("username");
  const keptUsername = typeof username === "string" ? username : "";

  const attempt = await checkLoginAttempt(
    { ip: await getClientIp(), username: keptUsername },
    getRateLimitDeps(),
  );
  if (attempt.status === "limited") {
    return { formError: rateLimitMessage(attempt.retryAfterSeconds), username: keptUsername };
  }
  if (attempt.status === "unavailable") {
    return { formError: UNAVAILABLE_MESSAGE, username: keptUsername };
  }

  const result = await authenticate(
    { username, password: formData.get("password") },
    { authenticator: await getPasswordAuthenticator() },
  );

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
