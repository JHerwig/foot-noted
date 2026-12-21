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

export type UsableAccesses = { status: "ok"; accesses: SharedAccess[] } | { status: "unavailable" };

// The shared accesses the user may use right now, decided on the server at every question, so that
// withdrawing an approval or restricting an access takes effect at once. If something cannot be
// read the result is "unavailable", never a guess in favor of the user.
export async function usableSharedAccesses(
  user: { id: string; role: string },
  deps: AccessDeps,
): Promise<UsableAccesses> {
  try {
    const settings = await deps.settings.read();
    const isAdmin = user.role === "admin";
    const approved = isAdmin ? false : await deps.approvals.isApproved(user.id);
    const accesses: SharedAccess[] = [];

    for (const access of SHARED_ACCESSES) {
      if (!mayUseShared(settings[access], { isAdmin, approved })) continue;
      if (access === "operator" && !(await deps.operatorKey.isAvailable())) continue;
      accesses.push(access);
    }
    return { status: "ok", accesses };
  } catch {
    return { status: "unavailable" };
  }
}
