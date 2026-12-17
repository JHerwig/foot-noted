export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "foot-noted-theme";
export const DARK_CLASS = "dark";
export const DARK_MEDIA_QUERY = "(prefers-color-scheme: dark)";

export function parseStoredTheme(raw: string | null): Theme | undefined {
  return raw === "light" || raw === "dark" ? raw : undefined;
}

// A manual choice wins, otherwise the system setting decides.
export function resolveTheme(stored: Theme | undefined, systemPrefersDark: boolean): Theme {
  if (stored) return stored;
  return systemPrefersDark ? "dark" : "light";
}

// Runs inline in <head> before the first paint so the wrong theme never flashes. It cannot import
// resolveTheme, so the same rule is written out here; theme.test.ts keeps both in agreement.
export const applyThemeInitScript = `
try {
  var stored = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
  var dark = stored === "dark" || (stored !== "light" && matchMedia(${JSON.stringify(DARK_MEDIA_QUERY)}).matches);
  document.documentElement.classList.toggle(${JSON.stringify(DARK_CLASS)}, dark);
} catch (error) {}
`;
