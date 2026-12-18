// Kept free of imports and path aliases: scripts/ run this file directly with Node's type stripping.
export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 32;
export const LOGIN_DOMAIN = "users.invalid";

// Characters that are valid in the local part of an e-mail address, because the username becomes one.
const ALLOWED_CHARACTERS = /^[a-z0-9._-]+$/;

export type UsernameFailure = "too-short" | "too-long" | "invalid-characters";
export type UsernameResult =
  { ok: true; username: string } | { ok: false; reason: UsernameFailure };

export function parseUsername(raw: string): UsernameResult {
  const username = raw.trim().toLowerCase();
  if (username.length < USERNAME_MIN_LENGTH) return { ok: false, reason: "too-short" };
  if (username.length > USERNAME_MAX_LENGTH) return { ok: false, reason: "too-long" };
  if (!ALLOWED_CHARACTERS.test(username)) return { ok: false, reason: "invalid-characters" };
  return { ok: true, username };
}

// Supabase Auth is e-mail based. This address is never shown and never receives mail (ADR 0005).
export function loginIdentity(username: string): string {
  return `${username}@${LOGIN_DOMAIN}`;
}
