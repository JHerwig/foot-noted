import { ACCESS_SCOPES, SHARED_ACCESSES } from "../domain/access";
import type { AccessSettingsStore } from "../infrastructure/supabase-access-settings";

// Only an admin changes who may use a shared access. The role is checked here, and again by the
// database (row level security), because no property may depend on the app code alone (ADR 0006).
export async function changeAccessScope(
  user: { role: string },
  access: unknown,
  scope: unknown,
  settings: Pick<AccessSettingsStore, "setScope">,
): Promise<"changed" | "invalid" | "forbidden" | "unavailable"> {
  if (user.role !== "admin") return "forbidden";

  const knownAccess = SHARED_ACCESSES.find((candidate) => candidate === access);
  const knownScope = ACCESS_SCOPES.find((candidate) => candidate === scope);
  if (!knownAccess || !knownScope) return "invalid";

  try {
    return (await settings.setScope(knownAccess, knownScope)) === "changed"
      ? "changed"
      : "forbidden";
  } catch {
    return "unavailable";
  }
}
