import { randomBytes } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { signedInSessionConfig } from "@/test-support/session";
import { createSessionClient } from "@/features/auth";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { readKeyStatus, removeApiKey, resolveApiKey, saveApiKey } from "../application/api-keys";
import { createAesKeyCipher } from "./aes-key-cipher";
import { createSupabaseKeyStore } from "./supabase-key-store";

afterAll(async () => {
  await deleteCreatedUsers();
});

const admin = adminClient();
const deps = {
  store: createSupabaseKeyStore(admin),
  cipher: createAesKeyCipher(randomBytes(32).toString("base64")),
};
const KEY = `sk-ant-${"a1B2".repeat(8)}`;

describe("api keys against a real Supabase", () => {
  it("stores, reads back, replaces and deletes a key", async () => {
    const user = await createTestUser();

    expect(await readKeyStatus(user.id, "claude", deps)).toEqual({ status: "none" });
    expect(await saveApiKey(user.id, "claude", KEY, deps)).toEqual({
      status: "saved",
      hint: "a1B2",
    });
    expect(await resolveApiKey(user.id, "claude", deps)).toBe(KEY);

    const other = `sk-ant-${"zZ9y".repeat(8)}`;
    await saveApiKey(user.id, "claude", other, deps);
    expect(await resolveApiKey(user.id, "claude", deps)).toBe(other);
    expect(await readKeyStatus(user.id, "claude", deps)).toEqual({ status: "set", hint: "zZ9y" });

    expect(await removeApiKey(user.id, "claude", deps)).toEqual({ status: "removed" });
    expect(await readKeyStatus(user.id, "claude", deps)).toEqual({ status: "none" });
  });

  it("keeps only the ciphertext in the database", async () => {
    const user = await createTestUser();
    await saveApiKey(user.id, "claude", KEY, deps);

    const { data, error } = await admin.from("user_api_keys").select("*").eq("user_id", user.id);

    expect(error).toBeNull();
    expect(JSON.stringify(data)).not.toContain(KEY);
  });

  it("does not hand the keys to anyone through the Data API, not even to their owner", async () => {
    const owner = await createTestUser();
    await saveApiKey(owner.id, "claude", KEY, deps);
    const client = createSessionClient(await signedInSessionConfig(owner));

    const read = await client.from("user_api_keys").select("*");
    const write = await client
      .from("user_api_keys")
      .insert({ user_id: owner.id, provider: "claude", ciphertext: "x", hint: "x" });

    expect(read.data ?? []).toEqual([]);
    expect(read.error ?? write.error).not.toBeNull();
    expect(write.error).not.toBeNull();
  });

  it("removes the keys with the account", async () => {
    const user = await createTestUser();
    await saveApiKey(user.id, "claude", KEY, deps);

    await admin.auth.admin.deleteUser(user.id);

    const { data } = await admin.from("user_api_keys").select("user_id").eq("user_id", user.id);
    expect(data).toEqual([]);
  });
});
