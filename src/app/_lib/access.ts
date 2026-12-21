import "server-only";
import { createSupabaseAccessSettings, type AccessDeps } from "@/features/access";
import {
  createSupabaseOperatorAccess,
  createSupabaseOperatorKeyOwner,
  resolveOperatorKey,
} from "@/features/keys";
import { getKeyDeps } from "./keys";
import { getAdminClient } from "./supabase-admin";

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
