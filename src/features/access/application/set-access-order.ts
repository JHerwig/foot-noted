import { parsePreferences } from "../domain/preferences";
import type { SetActiveDeps } from "./set-access-active";

// Saves the order the user chose. The accesses they switched off stay switched off. Like
// everything saved here, it never gives access: the plan asks what is available at every question.
export async function setAccessOrder(
  userId: string,
  order: unknown,
  deps: SetActiveDeps,
): Promise<"saved" | "invalid" | "unavailable"> {
  try {
    const current = await deps.preferences.read(userId);
    const next = parsePreferences({
      order,
      inactive: current?.inactive ?? [],
      preferred: current?.preferred,
    });
    if (!next) return "invalid";

    await deps.preferences.save(userId, next);
    return "saved";
  } catch {
    return "unavailable";
  }
}
