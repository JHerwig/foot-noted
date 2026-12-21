export const SOURCES_COLLAPSED_STORAGE_KEY = "foot-noted-sources-collapsed";

const COLLAPSED = "true";
const EXPANDED = "false";

// Anything but a stored "true" (nothing, garbage) leaves the column expanded.
export function parseStoredCollapsed(raw: string | null): boolean {
  return raw === COLLAPSED;
}

export function serializeCollapsed(collapsed: boolean): string {
  return collapsed ? COLLAPSED : EXPANDED;
}
