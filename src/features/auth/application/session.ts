export type PlaceholderCredentials = { email: string; password: string };

export type SignInOutcome = { ok: true } | { ok: false };

// Implemented by the infrastructure layer, faked in tests.
export type SessionGateway = {
  signIn(credentials: PlaceholderCredentials): Promise<SignInOutcome>;
  signOut(): Promise<void>;
  // Verified against the auth server, not merely read from the cookie.
  getVerifiedUserId(): Promise<string | null>;
};

export async function getCurrentUserId(deps: { gateway: SessionGateway }): Promise<string | null> {
  return deps.gateway.getVerifiedUserId();
}
