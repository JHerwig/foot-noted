import type { LoginFieldErrors } from "../application/login-logout";

export type AuthFormState = {
  fieldErrors?: LoginFieldErrors;
  formError?: string;
  // Kept so that a failed attempt does not clear the username (never the password).
  username?: string;
};
