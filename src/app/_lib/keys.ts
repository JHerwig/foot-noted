import "server-only";
import { verifyClaudeKey } from "@/features/chat";
import {
  createAesKeyCipher,
  createSupabaseKeyStore,
  type KeyDeps,
  type KeyVerifier,
} from "@/features/keys";
import { getKeysEnv, getLlmSelection } from "@/shared/config/server-env";
import { getAdminClient } from "./supabase-admin";

// The cipher is missing when no encryption secret is set up: keys can then be neither saved nor
// used, and the app says so instead of storing them in the clear.
export function getKeyDeps(): KeyDeps {
  const { KEY_ENCRYPTION_SECRET } = getKeysEnv();
  return {
    store: createSupabaseKeyStore(getAdminClient()),
    cipher: KEY_ENCRYPTION_SECRET ? createAesKeyCipher(KEY_ENCRYPTION_SECRET) : null,
    verifier: getLlmSelection().LLM_PROVIDER === "fake" ? undefined : claudeKeyVerifier,
  };
}

// The fake of the E2E tests asks nobody, so that those tests need no real key.
const claudeKeyVerifier: KeyVerifier = {
  verify: (_provider, key) => verifyClaudeKey(key),
};
