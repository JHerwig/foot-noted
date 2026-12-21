import { DEFAULT_ACCESS_ORDER, type Access, type AccessPreferences } from "../domain/preferences";

export type PlanDeps = {
  // The saved choice of the user, or null if they never made one. Throws on failure.
  preferences: { read(userId: string): Promise<AccessPreferences | null> };
  // The order the admin has set for their own list, or null. It is what a user gets who never
  // made a choice. Throws on failure.
  inheritedOrder: { read(): Promise<Access[] | null> };
};

// The accesses to try for a question, in this order (docs/features.md, F9): what the user may use
// and has not switched off. `available` is decided elsewhere (stored key, approval, settings) and
// always wins: a saved preference never gives an access back.
export async function planAccesses(
  input: { userId: string; available: ReadonlySet<Access> },
  deps: PlanDeps,
): Promise<Access[]> {
  const own = await readOrNull(() => deps.preferences.read(input.userId));
  const order = own?.order ?? (await readOrNull(() => deps.inheritedOrder.read())) ?? [];
  const inactive = own?.inactive ?? [];

  return (order.length > 0 ? order : [...DEFAULT_ACCESS_ORDER]).filter(
    (access) => input.available.has(access) && !inactive.includes(access),
  );
}

// A preference only narrows what is available, so when it cannot be read the default applies.
async function readOrNull<T>(read: () => Promise<T | null>): Promise<T | null> {
  try {
    return await read();
  } catch {
    return null;
  }
}
