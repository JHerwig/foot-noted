"use server";

import { redirect } from "next/navigation";
import {
  checkRegistrationAttempt,
  rateLimitMessage,
  register,
  type AuthFormState,
} from "@/features/auth";
import { ROUTES } from "@/shared/config/routes";
import { getMaxAccounts } from "@/shared/config/server-env";
import { getAccountGateway } from "../_lib/accounts";
import { getClientIp, getRateLimitDeps } from "../_lib/rate-limit";
import { getSessionGateway } from "../_lib/session";

const LIMIT_MESSAGE = "Aktuell sind keine weiteren Registrierungen möglich.";
const UNAVAILABLE_MESSAGE =
  "Die Registrierung ist gerade nicht möglich. Bitte versuche es in einem Moment erneut.";

export async function registerAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const username = formData.get("username");

  const attempt = await checkRegistrationAttempt({ ip: await getClientIp() }, getRateLimitDeps());
  if (attempt.status === "limited") {
    return { formError: rateLimitMessage(attempt.retryAfterSeconds) };
  }
  if (attempt.status === "unavailable") return { formError: UNAVAILABLE_MESSAGE };

  const result = await register(
    { username, password: formData.get("password") },
    {
      account: getAccountGateway(),
      session: await getSessionGateway(),
      maxAccounts: getMaxAccounts(),
    },
  );

  switch (result.status) {
    case "registered":
      redirect(ROUTES.notebooks);
    case "invalid-input":
      return {
        fieldErrors: result.fieldErrors,
        username: typeof username === "string" ? username : "",
      };
    case "limit-reached":
      return { formError: LIMIT_MESSAGE };
    case "unavailable":
      return { formError: UNAVAILABLE_MESSAGE };
  }
}
