import { z } from "zod";

export type PlaceholderCredentials = { email: string; password: string };

export type SignInOutcome = { ok: true } | { ok: false };

// Implemented by the infrastructure layer, faked in tests.
export type SessionGateway = {
  signIn(credentials: PlaceholderCredentials): Promise<SignInOutcome>;
  signOut(): Promise<void>;
  // Verified against the auth server, not merely read from the cookie.
  getVerifiedUserId(): Promise<string | null>;
};

export type LoginFieldErrors = { username?: string; password?: string };

export type LoginResult =
  | { status: "signed-in" }
  | { status: "invalid-input"; fieldErrors: LoginFieldErrors }
  | { status: "unavailable" };

const requiredText = (message: string) =>
  z.string({ error: message }).refine((value) => value.trim().length > 0, { error: message });

const loginInputSchema = z.object({
  username: requiredText("Bitte gib einen Benutzernamen ein."),
  password: requiredText("Bitte gib ein Passwort ein."),
});

// Until M2 the entered values are only checked for being non-empty. Every login is a session of
// the seeded placeholder user, whose credentials come from the server configuration.
export async function login(
  input: unknown,
  deps: { gateway: SessionGateway; placeholder: PlaceholderCredentials },
): Promise<LoginResult> {
  const parsed = loginInputSchema.safeParse(input);
  if (!parsed.success) {
    const { fieldErrors } = z.flattenError(parsed.error);
    return {
      status: "invalid-input",
      fieldErrors: { username: fieldErrors.username?.[0], password: fieldErrors.password?.[0] },
    };
  }

  const outcome = await deps.gateway.signIn(deps.placeholder);
  return outcome.ok ? { status: "signed-in" } : { status: "unavailable" };
}

export async function logout(deps: { gateway: SessionGateway }): Promise<void> {
  await deps.gateway.signOut();
}

export async function getCurrentUserId(deps: { gateway: SessionGateway }): Promise<string | null> {
  return deps.gateway.getVerifiedUserId();
}
