"use client";

import { useTheme } from "./use-theme";

// Mounted once in the root layout so that the app follows changes of the system setting on every
// screen, not only on those that show the theme switch.
export function ThemeSync() {
  useTheme();
  return null;
}
