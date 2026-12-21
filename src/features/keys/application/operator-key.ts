import { resolveApiKey, type KeyDeps } from "./api-keys";

// Who owns the key of the operator: the admin account (docs/features.md, F9). Only one admin is
// planned (ADR 0017).
export type OperatorKeyOwner = {
  // The id of the admin, or null if there is none. Throws on failure.
  findId(): Promise<string | null>;
};

// The Claude key of the operator is the one the admin stored for their own account. It is shared
// with the users the admin allows and never leaves the server. Anything that goes wrong means
// there is no usable key.
export async function resolveOperatorKey(
  owner: OperatorKeyOwner,
  deps: KeyDeps,
): Promise<string | null> {
  try {
    const adminId = await owner.findId();
    return adminId ? await resolveApiKey(adminId, "claude", deps) : null;
  } catch {
    return null;
  }
}
