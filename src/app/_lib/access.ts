import "server-only";
import {
  createSupabaseAccessPreferences,
  createSupabaseAccessSettings,
  type AccessDeps,
  type PlanDeps,
  type SetActiveDeps,
} from "@/features/access";
import {
  createSupabaseOperatorAccess,
  createSupabaseOperatorKeyOwner,
  resolveOperatorKey,
} from "@/features/keys";
import { getKeyDeps } from "./keys";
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
