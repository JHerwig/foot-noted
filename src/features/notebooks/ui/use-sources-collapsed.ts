"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  parseStoredCollapsed,
  serializeCollapsed,
  SOURCES_COLLAPSED_STORAGE_KEY,
} from "./sources-collapse";

// `storage` only fires in other tabs, so this tab notifies its own subscribers itself.
const listeners = new Set<() => void>();

// Keeps the choice alive in this page when storage is blocked.
let inMemoryCollapsed = false;

function readCollapsed(): boolean {
  try {
    return parseStoredCollapsed(localStorage.getItem(SOURCES_COLLAPSED_STORAGE_KEY));
  } catch {
    // Storage can be blocked (private mode, policies).
    return inMemoryCollapsed;
  }
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function writeCollapsed(collapsed: boolean): void {
  inMemoryCollapsed = collapsed;
  try {
    localStorage.setItem(SOURCES_COLLAPSED_STORAGE_KEY, serializeCollapsed(collapsed));
  } catch {
    // The choice then only lasts until the next reload, see inMemoryCollapsed.
  }
  listeners.forEach((notify) => notify());
}

export function useSourcesCollapsed(): { collapsed: boolean; toggle: () => void } {
  const collapsed = useSyncExternalStore(subscribe, readCollapsed, () => false);
  const toggle = useCallback(() => writeCollapsed(!readCollapsed()), []);
  return { collapsed, toggle };
}
