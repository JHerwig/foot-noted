import { loginIdentity, parseUsername } from "../domain/username";
import type { LoginFieldErrors } from "./login-field-errors";

export type AuthenticateOutcome = "signed-in" | "invalid-credentials" | "unavailable";

// Implemented by the infrastructure layer, faked in tests.
export type PasswordAuthenticator = {
  authenticate(credentials: { email: string; password: string }): Promise<AuthenticateOutcome>;
};

export type UserRole = "user" | "admin";
export type CurrentUser = { id: string; username: string; role: UserRole };

export type UserGateway = {
  // Verified against the auth server. Null without a valid session or without a profile.
  getCurrentUser(): Promise<CurrentUser | null>;
};

export type AuthenticateResult =
  | { status: "signed-in" }
  | { status: "invalid-input"; fieldErrors: LoginFieldErrors }
  | { status: "invalid-credentials" }
  | { status: "unavailable" };

const USERNAME_REQUIRED = "Bitte gib einen Benutzernamen ein.";
const PASSWORD_REQUIRED = "Bitte gib ein Passwort ein.";

const isBlank = (value: unknown) => typeof value !== "string" || value.trim().length === 0;

export async function authenticate(
  input: { username?: unknown; password?: unknown },
  deps: { authenticator: PasswordAuthenticator },
): Promise<AuthenticateResult> {
  if (isBlank(input.username) || isBlank(input.password)) {
    return {
      status: "invalid-input",
      fieldErrors: {
        username: isBlank(input.username) ? USERNAME_REQUIRED : undefined,
        password: isBlank(input.password) ? PASSWORD_REQUIRED : undefined,
      },
    };
  }

  const username = parseUsername(String(input.username));
  // A name that cannot exist gets the same answer as a wrong password, so that nothing is revealed.
  if (!username.ok) return { status: "invalid-credentials" };

  const outcome = await deps.authenticator.authenticate({
    email: loginIdentity(username.username),
    password: String(input.password),
  });
  return outcome === "signed-in" ? { status: "signed-in" } : { status: outcome };
}

export async function getCurrentUser(deps: { users: UserGateway }): Promise<CurrentUser | null> {
  return deps.users.getCurrentUser();
}
