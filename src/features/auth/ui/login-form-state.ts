import type { LoginFieldErrors } from "../application/session";

export type LoginFormState = {
  fieldErrors?: LoginFieldErrors;
  formError?: string;
  // Kept so that a failed attempt does not clear the username (never the password).
  username?: string;
};
