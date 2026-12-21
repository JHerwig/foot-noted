import "server-only";
import {
  createSupabaseAccessPreferences,
  createSupabaseAccessSettings,
  type AccessSettingsStore,
  type AccessDeps,
  type PlanDeps,
  type SetActiveDeps,
} from "@/features/access";
import {
  createSupabaseOperatorAccess,
  createSupabaseOperatorKeyOwner,
  resolveOperatorKey,
} from "@/features/keys";
import { createSessionClient } from "@/features/auth";
import { getKeyDeps } from "./keys";
import { sessionConfig } from "./session";
import { getAdminClient } from "./supabase-admin";

// The saved choices of the users, and the order of the admin for those who made none.
export function getPlanDeps(): SetActiveDeps & PlanDeps {
  const admin = getAdminClient();
  const preferences = createSupabaseAccessPreferences(admin);
  const owner = createSupabaseOperatorKeyOwner(admin);
  return {
    preferences,
    inheritedOrder: {
      read: async () => {
        const adminId = await owner.findId();
        return adminId ? ((await preferences.read(adminId))?.order ?? null) : null;
      },
    },
  };
}

// What decides, at every question, which shared accesses a user may use (docs/features.md, F9).
export function getAccessDeps(): AccessDeps {
  const admin = getAdminClient();
  const owner = createSupabaseOperatorKeyOwner(admin);
  return {
    settings: createSupabaseAccessSettings(admin),
    approvals: createSupabaseOperatorAccess(admin),
    operatorKey: {
      isAvailable: async () => (await resolveOperatorKey(owner, getKeyDeps())) !== null,
    },
  };
}

// The settings as the signed-in user: changing one needs an admin session, the database refuses
// everyone else (row level security).
export async function getAccessSettingsAsUser(): Promise<AccessSettingsStore> {
  return createSupabaseAccessSettings(createSessionClient(await sessionConfig()));
}
