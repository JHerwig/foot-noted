import type { Access } from "../domain/preferences";

// How the accesses are called wherever the user sees them.
export const ACCESS_NAMES: Record<Access, string> = {
  own: "Eigener Claude-Key",
  operator: "Betreiber-Key",
  cloudflare: "Cloudflare",
  groq: "Groq",
};
