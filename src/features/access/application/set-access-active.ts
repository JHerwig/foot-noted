import {
  DEFAULT_ACCESS_ORDER,
  ACCESSES,
  parsePreferences,
  type Access,
  type AccessPreferences,
} from "../domain/preferences";
import type { PlanDeps } from "./plan-accesses";

export type SetActiveDeps = {
  preferences: PlanDeps["preferences"] & {
    save(userId: string, preferences: AccessPreferences): Promise<void>;
  };
  inheritedOrder: PlanDeps["inheritedOrder"];
};

// Switches one access on or off for the user. Their order stays as it is, or is the one of the
// admin if they never chose. Whether the access is usable is not decided here: what is saved
// never gives access, the plan always asks what is available.
export async function setAccessActive(
  userId: string,
  access: unknown,
  active: unknown,
  deps: SetActiveDeps,
): Promise<"saved" | "invalid" | "unavailable"> {
  if (!ACCESSES.some((known) => known === access) || typeof active !== "boolean") return "invalid";
  const target = access as Access;

  try {
    const current = await deps.preferences.read(userId);
    const order = current?.order ?? (await deps.inheritedOrder.read()) ?? [...DEFAULT_ACCESS_ORDER];
    const others = (current?.inactive ?? []).filter((item) => item !== target);

    const next = parsePreferences({
      order,
      inactive: active ? others : [...others, target],
      preferred: current?.preferred,
    });
    if (!next) return "unavailable";
    await deps.preferences.save(userId, next);
    return "saved";
  } catch {
    return "unavailable";
  }
}
