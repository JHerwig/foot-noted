import type { Access } from "../domain/preferences";
import { DEFAULT_ACCESS_ORDER } from "../domain/preferences";
import { sharedAccessStates, type AccessDeps } from "./usable-accesses";
import type { PlanDeps } from "./plan-accesses";

export type DescribeDeps = AccessDeps & PlanDeps;

// One line of the list on the profile page. `usable`: the user may use it. `reason`: why not.
// `active`: it is used, which needs both usable and not switched off.
export type AccessEntry = {
  access: Access;
  usable: boolean;
  reason?: "no-key" | "not-approved" | "no-operator-key";
  active: boolean;
};

export type DescribedAccesses =
  { status: "ok"; entries: AccessEntry[] } | { status: "unavailable" };

// What the profile page shows: all accesses in the order they are tried, with what the user may
// use and what they switched on.
export async function describeAccesses(
  user: { id: string; role: string },
  input: { hasOwnKey: boolean },
  deps: DescribeDeps,
): Promise<DescribedAccesses> {
  const shared = await sharedAccessStates(user, deps);
  if (shared.status === "unavailable") return shared;

  const own = await readOrNull(() => deps.preferences.read(user.id));
  const order =
    own?.order ?? (await readOrNull(() => deps.inheritedOrder.read())) ?? DEFAULT_ACCESS_ORDER;
  const inactive = own?.inactive ?? [];

  return {
    status: "ok",
    entries: order.map((access) => {
      const state =
        access === "own"
          ? input.hasOwnKey
            ? { usable: true as const }
            : { usable: false as const, reason: "no-key" as const }
          : shared.states[access];
      const active = state.usable && !inactive.includes(access);
      return state.usable ? { access, usable: true, active } : { access, active, ...state };
    }),
  };
}

async function readOrNull<T>(read: () => Promise<T | null>): Promise<T | null> {
  try {
    return await read();
  } catch {
    return null;
  }
}
