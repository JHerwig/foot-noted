import "server-only";
import {
  ACCESS_NAMES,
  AUTO,
  createSupabaseAccessPreferences,
  describeAccesses,
  createSupabaseAccessSettings,
  type AccessSettingsStore,
  type AccessDeps,
  type PlanDeps,
  type SetActiveDeps,
} from "@/features/access";
import {
  createSupabaseOperatorAccess,
  createSupabaseOperatorKeyOwner,
  readKeyStatus,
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

// The dropdown below the question field: Auto and the accesses the user may use and has not
// switched off. Null if that cannot be read, then the chat has no dropdown and asks in Auto.
export async function getAccessChoiceFor(user: { id: string; role: string }): Promise<{
  options: { value: string; label: string; pill?: string }[];
  selected: string;
} | null> {
  const hasOwnKey = (await readKeyStatus(user.id, "claude", getKeyDeps())).status === "set";
  const deps = { ...getAccessDeps(), ...getPlanDeps() };
  const described = await describeAccesses(user, { hasOwnKey }, deps);
  if (described.status === "unavailable") return null;

  const usable = described.entries.filter((entry) => entry.usable && entry.active);
  const options = [
    {
      value: AUTO,
      label: "Automatisch",
      // The provider Automatisch asks first, so the user sees which one answers.
      pill: usable[0] ? `Automatisch · ${ACCESS_NAMES[usable[0].access]}` : undefined,
    },
    ...usable.map((entry) => ({ value: entry.access, label: ACCESS_NAMES[entry.access] })),
  ];
  const picked = await deps.preferences.read(user.id).catch(() => null);
  const selected = options.some((option) => option.value === picked?.preferred)
    ? (picked?.preferred ?? AUTO)
    : AUTO;
  return { options, selected };
}
