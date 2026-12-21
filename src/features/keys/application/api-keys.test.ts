import { describe, expect, it } from "vitest";
import { removeApiKey, resolveApiKey, saveApiKey, readKeyStatus, type KeyDeps } from "./api-keys";

const KEY = `sk-ant-${"a1B2".repeat(8)}`;

function setUp(overrides: Partial<KeyDeps> = {}) {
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
      encrypt: (plain) => `enc(${plain.split("").reverse().join("")})`,
      decrypt: (cipher) => cipher.slice(4, -1).split("").reverse().join(""),
    },
    ...overrides,
  };
  return { deps, rows };
}

describe("saveApiKey", () => {
  it("stores the key encrypted and reports only its end", async () => {
    const { deps, rows } = setUp();

    expect(await saveApiKey("u1", "claude", ` ${KEY} `, deps)).toEqual({
      status: "saved",
      hint: "a1B2",
    });

    const stored = rows.get("u1:claude");
    expect(stored?.hint).toBe("a1B2");
    expect(stored?.ciphertext).not.toContain(KEY);
  });

  it("replaces an earlier key", async () => {
    const { deps } = setUp();
    await saveApiKey("u1", "claude", KEY, deps);

    const other = `sk-ant-${"zZ9y".repeat(8)}`;
    expect(await saveApiKey("u1", "claude", other, deps)).toEqual({
      status: "saved",
      hint: "zZ9y",
    });
    expect(await resolveApiKey("u1", "claude", deps)).toBe(other);
  });

  it("refuses a key of the wrong shape and stores nothing", async () => {
    const { deps, rows } = setUp();

    expect(await saveApiKey("u1", "claude", "nope", deps)).toEqual({ status: "invalid" });
    expect(rows.size).toBe(0);
  });

  it("reports a store that fails, without the key", async () => {
    const { deps } = setUp({
      store: {
        upsert: async () => {
          throw new Error(`down ${KEY}`);
        },
        remove: async () => undefined,
        find: async () => null,
      },
    });

    const result = await saveApiKey("u1", "claude", KEY, deps);

    expect(result).toEqual({ status: "unavailable" });
    expect(JSON.stringify(result)).not.toContain(KEY);
  });

  it("reports a missing encryption secret as not set up", async () => {
    const { deps } = setUp({ cipher: null });

    expect(await saveApiKey("u1", "claude", KEY, deps)).toEqual({ status: "not-configured" });
  });
});

describe("removeApiKey", () => {
  it("deletes the key", async () => {
    const { deps, rows } = setUp();
    await saveApiKey("u1", "claude", KEY, deps);

    expect(await removeApiKey("u1", "claude", deps)).toEqual({ status: "removed" });
    expect(rows.size).toBe(0);
  });

  it("is fine with a key that is not there", async () => {
    const { deps } = setUp();

    expect(await removeApiKey("u1", "claude", deps)).toEqual({ status: "removed" });
  });

  it("reports a store that fails", async () => {
    const { deps } = setUp({
      store: {
        upsert: async () => undefined,
        remove: async () => {
          throw new Error("down");
        },
        find: async () => null,
      },
    });

    expect(await removeApiKey("u1", "claude", deps)).toEqual({ status: "unavailable" });
  });
});

describe("readKeyStatus", () => {
  it("says whether a key is set and shows its end, never the key", async () => {
    const { deps } = setUp();
    expect(await readKeyStatus("u1", "claude", deps)).toEqual({ status: "none" });

    await saveApiKey("u1", "claude", KEY, deps);

    expect(await readKeyStatus("u1", "claude", deps)).toEqual({ status: "set", hint: "a1B2" });
  });

  it("keeps the keys of different users apart", async () => {
    const { deps } = setUp();
    await saveApiKey("u1", "claude", KEY, deps);

    expect(await readKeyStatus("u2", "claude", deps)).toEqual({ status: "none" });
  });

  it("reports a store that fails", async () => {
    const { deps } = setUp({
      store: {
        upsert: async () => undefined,
        remove: async () => undefined,
        find: async () => {
          throw new Error("down");
        },
      },
    });

    expect(await readKeyStatus("u1", "claude", deps)).toEqual({ status: "unavailable" });
  });
});

describe("resolveApiKey", () => {
  it("returns the plain key for the server to use", async () => {
    const { deps } = setUp();
    await saveApiKey("u1", "claude", KEY, deps);

    expect(await resolveApiKey("u1", "claude", deps)).toBe(KEY);
  });

  it("returns nothing when there is no key, no secret or the store fails", async () => {
    const { deps } = setUp();
    expect(await resolveApiKey("u1", "claude", deps)).toBeNull();

    await saveApiKey("u1", "claude", KEY, deps);
    expect(await resolveApiKey("u1", "claude", { ...deps, cipher: null })).toBeNull();

    const broken = {
      ...deps,
      store: {
        ...deps.store,
        find: async () => {
          throw new Error("down");
        },
      },
    };
    expect(await resolveApiKey("u1", "claude", broken)).toBeNull();
  });

  it("returns nothing for a key that cannot be decrypted, e.g. after the secret changed", async () => {
    const { deps } = setUp();
    await saveApiKey("u1", "claude", KEY, deps);
    const wrongSecret = {
      ...deps,
      cipher: {
        encrypt: deps.cipher?.encrypt ?? (() => ""),
        decrypt: () => {
          throw new Error("bad");
        },
      },
    };

    expect(await resolveApiKey("u1", "claude", wrongSecret)).toBeNull();
  });
});

describe("readKeyStatus after the encryption secret changed", () => {
  const otherSecret: KeyDeps["cipher"] = {
    encrypt: (plain) => plain,
    decrypt: () => {
      throw new Error("wrong secret");
    },
  };

  it("treats a key that cannot be decrypted as not set, like resolveApiKey does", async () => {
    const { deps } = setUp();
    await saveApiKey("u1", "claude", KEY, deps);

    expect(await readKeyStatus("u1", "claude", { ...deps, cipher: otherSecret })).toEqual({
      status: "none",
    });
  });

  it("still shows a key that decrypts with the current secret", async () => {
    const { deps } = setUp();
    await saveApiKey("u1", "claude", KEY, deps);

    expect(await readKeyStatus("u1", "claude", deps)).toEqual({ status: "set", hint: "a1B2" });
  });

  it("keeps showing the stored key when there is no secret to check it with", async () => {
    const { deps } = setUp();
    await saveApiKey("u1", "claude", KEY, deps);

    expect(await readKeyStatus("u1", "claude", { ...deps, cipher: null })).toEqual({
      status: "set",
      hint: "a1B2",
    });
  });
});

describe("saveApiKey with a check at the provider", () => {
  const verifying = (verdict: "valid" | "invalid" | "unreachable") => {
    const checked: string[] = [];
    const verifier: NonNullable<KeyDeps["verifier"]> = {
      async verify(_provider, key) {
        checked.push(key);
        return verdict;
      },
    };
    return { verifier, checked };
  };

  it("stores a key the provider accepts, after checking it", async () => {
    const { verifier, checked } = verifying("valid");
    const { deps, rows } = setUp({ verifier });

    expect(await saveApiKey("u1", "claude", ` ${KEY} `, deps)).toEqual({
      status: "saved",
      hint: "a1B2",
    });
    expect(checked).toEqual([KEY]);
    expect(rows.has("u1:claude")).toBe(true);
  });

  it("does not store a key the provider refuses", async () => {
    const { deps, rows } = setUp({ verifier: verifying("invalid").verifier });

    expect(await saveApiKey("u1", "claude", KEY, deps)).toEqual({ status: "rejected" });
    expect(rows.size).toBe(0);
  });

  it("does not store a key it could not check, and says so", async () => {
    const { deps, rows } = setUp({ verifier: verifying("unreachable").verifier });

    expect(await saveApiKey("u1", "claude", KEY, deps)).toEqual({ status: "unverifiable" });
    expect(rows.size).toBe(0);
  });

  it("keeps the old key when the new one is refused", async () => {
    const { deps, rows } = setUp();
    await saveApiKey("u1", "claude", KEY, deps);
    const before = rows.get("u1:claude");

    const other = `sk-ant-${"zZ9y".repeat(8)}`;
    await saveApiKey("u1", "claude", other, { ...deps, verifier: verifying("invalid").verifier });

    expect(rows.get("u1:claude")).toEqual(before);
  });

  it("asks the provider neither for a key of the wrong shape nor without a secret", async () => {
    const { verifier, checked } = verifying("valid");
    const { deps } = setUp({ verifier });

    await saveApiKey("u1", "claude", "nope", deps);
    await saveApiKey("u1", "claude", KEY, { ...deps, cipher: null });

    expect(checked).toEqual([]);
  });
});
