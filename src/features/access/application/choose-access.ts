import {
  ACCESSES,
  DEFAULT_ACCESS_ORDER,
  parsePreferences,
  type Access,
} from "../domain/preferences";
import type { SetActiveDeps } from "./set-access-active";

export const AUTO = "auto";

// Saves the access the user picked by hand in the chat, or "auto" for the order of their list.
// Their order and the accesses they switched off stay as they are. Whether the pick is usable is
// not decided here: the plan asks what is available at every question.
export async function chooseAccess(
  userId: string,
  choice: unknown,
  deps: SetActiveDeps,
): Promise<"saved" | "invalid" | "unavailable"> {
  const preferred: Access | null | undefined =
    choice === AUTO ? null : ACCESSES.find((access) => access === choice);
  if (preferred === undefined) return "invalid";

  try {
    const current = await deps.preferences.read(userId);
    const order = current?.order ?? (await deps.inheritedOrder.read()) ?? [...DEFAULT_ACCESS_ORDER];
    const next = parsePreferences({ order, inactive: current?.inactive ?? [], preferred });
    if (!next) return "unavailable";

    await deps.preferences.save(userId, next);
    return "saved";
  } catch {
    return "unavailable";
  }
}
