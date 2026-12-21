import { afterAll, describe, expect, it } from "vitest";
import { createSessionClient } from "@/features/auth";
import { signedInSessionConfig } from "@/test-support/session";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import type { AccessPreferences } from "../domain/preferences";
import { createSupabaseAccessPreferences } from "./supabase-access-preferences";

afterAll(async () => {
  await deleteCreatedUsers();
});

const CHOICE: AccessPreferences = {
  order: ["groq", "own", "operator", "cloudflare"],
  inactive: ["operator"],
};

async function asUser() {
  const user = await createTestUser();
  const store = createSupabaseAccessPreferences(
    createSessionClient(await signedInSessionConfig(user)),
  );
  return { user, store };
}

describe("access preferences against a real Supabase", () => {
  it("has nothing for a user who never chose", async () => {
    const { user, store } = await asUser();

    expect(await store.read(user.id)).toBeNull();
  });

  it("saves the choice of a user and reads it back, also after a change", async () => {
    const { user, store } = await asUser();

    await store.save(user.id, CHOICE);
    expect(await store.read(user.id)).toEqual(CHOICE);

    const changed: AccessPreferences = {
      order: ["own", "operator", "cloudflare", "groq"],
      inactive: [],
    };
    await store.save(user.id, changed);
    expect(await store.read(user.id)).toEqual(changed);
  });

  it("is read for the admin with the secret key, as the default of the others", async () => {
    const { user, store } = await asUser();
    await store.save(user.id, CHOICE);

    expect(await createSupabaseAccessPreferences(adminClient()).read(user.id)).toEqual(CHOICE);
  });

  it("does not let a user read or write the choice of another", async () => {
    const owner = await asUser();
    const stranger = await asUser();
    await owner.store.save(owner.user.id, CHOICE);

    expect(await stranger.store.read(owner.user.id)).toBeNull();
    await expect(
      stranger.store.save(owner.user.id, { order: CHOICE.order, inactive: [] }),
    ).rejects.toThrow();
    expect(await owner.store.read(owner.user.id)).toEqual(CHOICE);
  });

  it("refuses an order that is not complete, whatever the client sends", async () => {
    const { user } = await asUser();
    const client = createSessionClient(await signedInSessionConfig(user));

    const missing = await client
      .from("access_preferences")
      .insert({ user_id: user.id, access_order: ["own", "groq"], inactive: [] });
    const unknown = await client.from("access_preferences").insert({
      user_id: user.id,
      access_order: ["own", "operator", "cloudflare", "groq"],
      inactive: ["openai"],
    });

    expect(missing.error).not.toBeNull();
    expect(unknown.error).not.toBeNull();
  });

  it("is gone with the account", async () => {
    const { user, store } = await asUser();
    await store.save(user.id, CHOICE);

    await adminClient().auth.admin.deleteUser(user.id);

    expect(await createSupabaseAccessPreferences(adminClient()).read(user.id)).toBeNull();
  });
});
