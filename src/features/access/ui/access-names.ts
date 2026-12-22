import type { Access } from "../domain/preferences";

// How the providers are called wherever the user sees them.
export const ACCESS_NAMES: Record<Access, string> = {
  own: "Eigener Claude-Key",
  operator: "Admins Claude-Key",
  cloudflare: "Cloudflare",
  groq: "Groq",
};
