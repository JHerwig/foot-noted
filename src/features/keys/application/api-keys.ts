import { checkApiKey, hintOf, type KeyProvider } from "../domain/api-key";

export type StoredKey = { ciphertext: string; hint: string };

// Implemented by the infrastructure layer with the secret key of the database: the table has no
// policy, so no user reaches it through the Data API. Throw on failure.
export type KeyStore = {
  upsert(userId: string, provider: KeyProvider, ciphertext: string, hint: string): Promise<void>;
  remove(userId: string, provider: KeyProvider): Promise<void>;
  find(userId: string, provider: KeyProvider): Promise<StoredKey | null>;
};

export type KeyCipher = {
  encrypt(plain: string): string;
  // Throws for a ciphertext that does not belong to the secret.
  decrypt(cipher: string): string;
};

// `cipher` is null when no encryption secret is set up. Then no key can be stored or used.
export type KeyDeps = { store: KeyStore; cipher: KeyCipher | null };

export type SaveKeyResult =
  | { status: "saved"; hint: string }
  | { status: "invalid" }
  | { status: "not-configured" }
  | { status: "unavailable" };

// Results never contain the key, not even in a failure.
export async function saveApiKey(
  userId: string,
  provider: KeyProvider,
  input: string,
  deps: KeyDeps,
): Promise<SaveKeyResult> {
  const checked = checkApiKey(provider, input);
  if (!checked.ok) return { status: "invalid" };
  if (!deps.cipher) return { status: "not-configured" };

  const hint = hintOf(checked.key);
  try {
    await deps.store.upsert(userId, provider, deps.cipher.encrypt(checked.key), hint);
    return { status: "saved", hint };
  } catch {
    return { status: "unavailable" };
  }
}

export async function removeApiKey(
  userId: string,
  provider: KeyProvider,
  deps: Pick<KeyDeps, "store">,
): Promise<{ status: "removed" } | { status: "unavailable" }> {
  try {
    await deps.store.remove(userId, provider);
    return { status: "removed" };
  } catch {
    return { status: "unavailable" };
  }
}

export type KeyStatus = { status: "none" } | { status: "set"; hint: string };

export async function readKeyStatus(
  userId: string,
  provider: KeyProvider,
  deps: Pick<KeyDeps, "store">,
): Promise<KeyStatus | { status: "unavailable" }> {
  try {
    const stored = await deps.store.find(userId, provider);
    return stored ? { status: "set", hint: stored.hint } : { status: "none" };
  } catch {
    return { status: "unavailable" };
  }
}

// For the server only: the plain key to call the provider with. Anything that goes wrong means
// there is no usable key.
export async function resolveApiKey(
  userId: string,
  provider: KeyProvider,
  deps: KeyDeps,
): Promise<string | null> {
  if (!deps.cipher) return null;
  try {
    const stored = await deps.store.find(userId, provider);
    return stored ? deps.cipher.decrypt(stored.ciphertext) : null;
  } catch {
    return null;
  }
}
