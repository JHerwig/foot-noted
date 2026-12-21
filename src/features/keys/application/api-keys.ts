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

// Asks the provider whether it accepts a key. A key without balance or at its limit counts as
// valid, only a refusal makes it invalid. "unreachable" means nothing is known.
export type KeyVerifier = {
  verify(provider: KeyProvider, key: string): Promise<"valid" | "invalid" | "unreachable">;
};

// `cipher` is null when no encryption secret is set up. Then no key can be stored or used. Without
// a `verifier` a key is stored without asking the provider.
export type KeyDeps = { store: KeyStore; cipher: KeyCipher | null; verifier?: KeyVerifier };

export type SaveKeyResult =
  | { status: "saved"; hint: string }
  | { status: "invalid" }
  // The provider does not accept the key.
  | { status: "rejected" }
  // The provider could not be asked, so the key is not stored.
  | { status: "unverifiable" }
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

  if (deps.verifier) {
    const verdict = await deps.verifier.verify(provider, checked.key);
    if (verdict === "invalid") return { status: "rejected" };
    if (verdict === "unreachable") return { status: "unverifiable" };
  }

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

// With a cipher, a key that cannot be decrypted (the secret changed) counts as not set, as it does
// for resolveApiKey. Without one there is nothing to check it with, so it stays visible and the
// user can still delete it.
export async function readKeyStatus(
  userId: string,
  provider: KeyProvider,
  deps: Pick<KeyDeps, "store"> & Partial<Pick<KeyDeps, "cipher">>,
): Promise<KeyStatus | { status: "unavailable" }> {
  try {
    const stored = await deps.store.find(userId, provider);
    if (!stored) return { status: "none" };
    if (deps.cipher && !canDecrypt(deps.cipher, stored.ciphertext)) return { status: "none" };
    return { status: "set", hint: stored.hint };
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

function canDecrypt(cipher: KeyCipher, ciphertext: string): boolean {
  try {
    cipher.decrypt(ciphertext);
    return true;
  } catch {
    return false;
  }
}
