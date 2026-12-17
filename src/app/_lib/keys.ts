import "server-only";
import { createAesKeyCipher, createSupabaseKeyStore, type KeyDeps } from "@/features/keys";
import { getKeysEnv } from "@/shared/config/server-env";
import { getAdminClient } from "./supabase-admin";

// The cipher is missing when no encryption secret is set up: keys can then be neither saved nor
// used, and the app says so instead of storing them in the clear.
export function getKeyDeps(): KeyDeps {
  const { KEY_ENCRYPTION_SECRET } = getKeysEnv();
  return {
    store: createSupabaseKeyStore(getAdminClient()),
    cipher: KEY_ENCRYPTION_SECRET ? createAesKeyCipher(KEY_ENCRYPTION_SECRET) : null,
  };
}
