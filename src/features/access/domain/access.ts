// The accesses of the operator that the admin can share (docs/features.md, F9). The own key of a
// user is not among them: it belongs to the user.
export const SHARED_ACCESSES = ["operator", "cloudflare", "groq"] as const;
export type SharedAccess = (typeof SHARED_ACCESSES)[number];

// "all": every user may use it. "approved": only users the admin approved, and the admin.
export const ACCESS_SCOPES = ["all", "approved"] as const;
export type AccessScope = (typeof ACCESS_SCOPES)[number];

export type AccessSettings = Record<SharedAccess, AccessScope>;

// What applies until the admin changes it.
export const DEFAULT_ACCESS_SETTINGS: AccessSettings = {
  operator: "approved",
  cloudflare: "all",
  groq: "all",
};

export function mayUseShared(
  scope: AccessScope,
  user: { isAdmin: boolean; approved: boolean },
): boolean {
  return user.isAdmin || scope === "all" || user.approved;
}
