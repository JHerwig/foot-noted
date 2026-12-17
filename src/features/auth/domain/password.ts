export const PASSWORD_MIN_LENGTH = 8;
// bcrypt only uses the first 72 bytes. Longer passwords would silently be cut off.
export const PASSWORD_MAX_BYTES = 72;

export type PasswordFailure = "too-short" | "too-long";
export type PasswordCheck = { ok: true } | { ok: false; reason: PasswordFailure };

export function checkPassword(password: string): PasswordCheck {
  if (password.length < PASSWORD_MIN_LENGTH) return { ok: false, reason: "too-short" };
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) {
    return { ok: false, reason: "too-long" };
  }
  return { ok: true };
}
