export const KEY_PROVIDERS = ["claude"] as const;
export type KeyProvider = (typeof KEY_PROVIDERS)[number];

const CLAUDE_PREFIX = "sk-ant-";
const MIN_KEY_CHARS = 20;
const MAX_KEY_CHARS = 300;
const HINT_CHARS = 4;
const KEY_CHARACTERS = /^[A-Za-z0-9_-]+$/;

export type KeyCheck = { ok: true; key: string } | { ok: false; reason: "invalid" };

// Only the shape is checked here. Whether the provider accepts the key is checked when it is saved
// (ADR 0018) and shows again when it is used.
export function checkApiKey(provider: KeyProvider, input: string): KeyCheck {
  const key = input.trim();
  const plausible =
    key.length >= MIN_KEY_CHARS &&
    key.length <= MAX_KEY_CHARS &&
    KEY_CHARACTERS.test(key) &&
    key.startsWith(providerPrefix(provider));
  return plausible ? { ok: true, key } : { ok: false, reason: "invalid" };
}

function providerPrefix(provider: KeyProvider): string {
  switch (provider) {
    case "claude":
      return CLAUDE_PREFIX;
  }
}

// The end of a key tells keys apart without giving anything away.
export function hintOf(key: string): string {
  return key.slice(-HINT_CHARS);
}
