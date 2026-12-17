"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  DARK_CLASS,
  DARK_MEDIA_QUERY,
  parseStoredTheme,
  resolveTheme,
  THEME_STORAGE_KEY,
  type Theme,
} from "./theme";

function readStoredTheme(): Theme | undefined {
  try {
    return parseStoredTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    // Storage can be blocked (private mode, policies). The system setting still applies.
    return undefined;
  }
}

function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle(DARK_CLASS, theme === "dark");
}

// The <html> class is the single source of truth. It is set before first paint by the init script.
function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

  const media = matchMedia(DARK_MEDIA_QUERY);
  const followSystem = () => {
    if (readStoredTheme()) return;
    applyTheme(resolveTheme(undefined, media.matches));
  };
  media.addEventListener("change", followSystem);

  return () => {
    observer.disconnect();
    media.removeEventListener("change", followSystem);
  };
}

function getSnapshot(): Theme {
  return document.documentElement.classList.contains(DARK_CLASS) ? "dark" : "light";
}

function getServerSnapshot(): Theme {
  return "light";
}

export function useTheme(): { theme: Theme; setTheme: (theme: Theme) => void } {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setTheme = useCallback((next: Theme) => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // The choice then only lasts until the next reload.
    }
    applyTheme(next);
  }, []);

  return { theme, setTheme };
}
