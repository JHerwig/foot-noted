// All the ways to ask: the own key of the user and the shared accesses of the operator.
export const ACCESSES = ["own", "operator", "cloudflare", "groq"] as const;
export type Access = (typeof ACCESSES)[number];

// The order a user gets until the admin or they set their own (docs/features.md, F9).
export const DEFAULT_ACCESS_ORDER: readonly Access[] = ACCESSES;

// `order` lists every access exactly once, `inactive` the ones the user switched off. `preferred`
// is the one they picked by hand in the chat, absent for Auto.
export type AccessPreferences = { order: Access[]; inactive: Access[]; preferred?: Access };

const isAccess = (value: unknown): value is Access => ACCESSES.some((access) => access === value);

const isListOfAccesses = (value: unknown): value is Access[] =>
  Array.isArray(value) && value.every(isAccess);

const hasNoDuplicates = (list: readonly Access[]) => new Set(list).size === list.length;

// Everything that comes from the client goes through here. Null for anything that is not a
// complete order and a list of switched-off accesses.
export function parsePreferences(input: unknown): AccessPreferences | null {
  if (typeof input !== "object" || input === null) return null;
  const { order, inactive, preferred } = input as {
    order?: unknown;
    inactive?: unknown;
    preferred?: unknown;
  };

  if (!isListOfAccesses(order) || !isListOfAccesses(inactive)) return null;
  if (order.length !== ACCESSES.length || !hasNoDuplicates(order)) return null;
  if (!hasNoDuplicates(inactive)) return null;
  if (preferred === undefined || preferred === null) return { order, inactive };
  return isAccess(preferred) ? { order, inactive, preferred } : null;
}
