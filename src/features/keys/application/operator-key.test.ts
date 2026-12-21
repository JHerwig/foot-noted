import { describe, expect, it } from "vitest";
import { saveApiKey, type KeyDeps } from "./api-keys";
import { resolveOperatorKey, type OperatorKeyOwner } from "./operator-key";

const KEY = `sk-ant-${"a1B2".repeat(8)}`;

function setUp(owner: OperatorKeyOwner) {
  const rows = new Map<string, { ciphertext: string; hint: string }>();
  const deps: KeyDeps = {
    store: {
      async upsert(userId, provider, ciphertext, hint) {
        rows.set(`${userId}:${provider}`, { ciphertext, hint });
      },
      async remove(userId, provider) {
        rows.delete(`${userId}:${provider}`);
      },
      async find(userId, provider) {
        return rows.get(`${userId}:${provider}`) ?? null;
      },
    },
    cipher: {
      encrypt: (plain) => `enc(${plain})`,
      decrypt: (cipher) => cipher.slice(4, -1),
    },
  };
  return { deps, owner };
}

const adminOwner: OperatorKeyOwner = { findId: async () => "admin-1" };

describe("resolveOperatorKey", () => {
  it("is the Claude key the admin stored", async () => {
    const { deps } = setUp(adminOwner);
    await saveApiKey("admin-1", "claude", KEY, deps);

    expect(await resolveOperatorKey(adminOwner, deps)).toBe(KEY);
  });

  it("is nothing as long as the admin has stored no key", async () => {
    const { deps } = setUp(adminOwner);
    await saveApiKey("someone-else", "claude", KEY, deps);

    expect(await resolveOperatorKey(adminOwner, deps)).toBeNull();
  });

  it("is nothing when there is no admin", async () => {
    const { deps } = setUp(adminOwner);

    expect(await resolveOperatorKey({ findId: async () => null }, deps)).toBeNull();
  });

  it("is nothing when the admin cannot be found or the key cannot be read", async () => {
    const { deps } = setUp(adminOwner);
    const failing: OperatorKeyOwner = {
      findId: async () => {
        throw new Error("down");
      },
    };

    expect(await resolveOperatorKey(failing, deps)).toBeNull();
    expect(await resolveOperatorKey(adminOwner, { ...deps, cipher: null })).toBeNull();
  });
});
