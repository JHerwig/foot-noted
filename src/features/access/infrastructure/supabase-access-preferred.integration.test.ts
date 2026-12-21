import { afterAll, describe, expect, it } from "vitest";
import { createSessionClient } from "@/features/auth";
import { signedInSessionConfig } from "@/test-support/session";
import { createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import type { AccessPreferences } from "../domain/preferences";
import { createSupabaseAccessPreferences } from "./supabase-access-preferences";

afterAll(async () => {
  await deleteCreatedUsers();
});

const ORDER: AccessPreferences["order"] = ["own", "operator", "cloudflare", "groq"];

async function asUser() {
  const user = await createTestUser();
  const client = createSessionClient(await signedInSessionConfig(user));
  return { user, client, store: createSupabaseAccessPreferences(client) };
}

describe("the access picked by hand against a real Supabase", () => {
  it("saves the pick, reads it back and clears it again", async () => {
    const { user, store } = await asUser();

    await store.save(user.id, { order: ORDER, inactive: [], preferred: "cloudflare" });
    expect(await store.read(user.id)).toEqual({
      order: ORDER,
      inactive: [],
      preferred: "cloudflare",
    });

    await store.save(user.id, { order: ORDER, inactive: [] });
    expect((await store.read(user.id))?.preferred).toBeUndefined();
  });

  it("refuses an access that does not exist, whatever the client sends", async () => {
    const { user, client } = await asUser();

    const result = await client
      .from("access_preferences")
      .insert({ user_id: user.id, access_order: ORDER, inactive: [], preferred: "openai" });

    expect(result.error).not.toBeNull();
  });
});
