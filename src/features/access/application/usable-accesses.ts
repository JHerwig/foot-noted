import {
  SHARED_ACCESSES,
  mayUseShared,
  type AccessSettings,
  type SharedAccess,
} from "../domain/access";

export type AccessDeps = {
  // Each of these throws when the data cannot be read.
  settings: { read(): Promise<AccessSettings> };
  // Whether the admin approved the user (profiles.operator_key_approved).
  approvals: { isApproved(userId: string): Promise<boolean> };
  // Whether the admin has stored the Claude key that the operator shares.
  operatorKey: { isAvailable(): Promise<boolean> };
};

// Why a shared access is not usable: the admin has not approved it for the user, or it is the key
// of the operator and the admin has not stored one.
export type SharedState =
  { usable: true } | { usable: false; reason: "not-approved" | "no-operator-key" };

export type SharedStates =
  { status: "ok"; states: Record<SharedAccess, SharedState> } | { status: "unavailable" };

// Decided on the server at every question, so that withdrawing an approval or restricting an
// access takes effect at once. If something cannot be read the result is "unavailable", never a
// guess in favor of the user.
export async function sharedAccessStates(
  user: { id: string; role: string },
  deps: AccessDeps,
): Promise<SharedStates> {
  try {
    const settings = await deps.settings.read();
    const isAdmin = user.role === "admin";
    const approved = isAdmin ? false : await deps.approvals.isApproved(user.id);
    const states = {} as Record<SharedAccess, SharedState>;

    for (const access of SHARED_ACCESSES) {
      if (!mayUseShared(settings[access], { isAdmin, approved })) {
        states[access] = { usable: false, reason: "not-approved" };
      } else if (access === "operator" && !(await deps.operatorKey.isAvailable())) {
        states[access] = { usable: false, reason: "no-operator-key" };
      } else {
        states[access] = { usable: true };
      }
    }
    return { status: "ok", states };
  } catch {
    return { status: "unavailable" };
  }
}

export type UsableAccesses = { status: "ok"; accesses: SharedAccess[] } | { status: "unavailable" };

// The shared accesses the user may use right now.
export async function usableSharedAccesses(
  user: { id: string; role: string },
  deps: AccessDeps,
): Promise<UsableAccesses> {
  const result = await sharedAccessStates(user, deps);
  if (result.status === "unavailable") return result;

  return {
    status: "ok",
    accesses: SHARED_ACCESSES.filter((access) => result.states[access].usable),
  };
}
