import { afterAll, describe, expect, it } from "vitest";
import {
  adminClient,
  anonymousClient,
  createTestUser,
  deleteCreatedUsers,
  signedInClient,
} from "@/test-support/supabase";

afterAll(deleteCreatedUsers);

describe("profiles table, called directly through the Data API", () => {
  it("lets a user read only their own profile", async () => {
    const [alice, bob] = await Promise.all([createTestUser(), createTestUser()]);
    const asAlice = await signedInClient(alice);

    const { data, error } = await asAlice.from("profiles").select("id, username, role");

    expect(error).toBeNull();
    expect(data).toEqual([{ id: alice.id, username: alice.username, role: "user" }]);
    expect(data?.some((row) => row.id === bob.id)).toBe(false);
  });

  it.each([{ role: "admin" }, { is_protected: true }, { username: "someone-else" }])(
    "rejects a user who tries to change %j on their own row",
    async (change) => {
      const user = await createTestUser();
      const client = await signedInClient(user);

      const { error } = await client.from("profiles").update(change).eq("id", user.id);

      expect(error).not.toBeNull();
      const { data } = await adminClient().from("profiles").select("*").eq("id", user.id).single();
      expect(data).toMatchObject({ role: "user", is_protected: false, username: user.username });
    },
  );

  it("lets a user change their own e-mail address", async () => {
    const user = await createTestUser();
    const client = await signedInClient(user);

    const { error } = await client
      .from("profiles")
      .update({ email: "me@example.com" })
      .eq("id", user.id);

    expect(error).toBeNull();
    const { data } = await adminClient()
      .from("profiles")
      .select("email")
      .eq("id", user.id)
      .single();
    expect(data?.email).toBe("me@example.com");
  });

  it("does not let a user change the e-mail address of someone else", async () => {
    const [alice, bob] = await Promise.all([createTestUser(), createTestUser()]);
    const asAlice = await signedInClient(alice);

    await asAlice.from("profiles").update({ email: "evil@example.com" }).eq("id", bob.id);

    const { data } = await adminClient().from("profiles").select("email").eq("id", bob.id).single();
    expect(data?.email).toBeNull();
  });

  it("does not let a user insert or delete profiles", async () => {
    const user = await createTestUser();
    const client = await signedInClient(user);

    const insert = await client.from("profiles").insert({ id: user.id, username: "forged" });
    const remove = await client.from("profiles").delete().eq("id", user.id);

    expect(insert.error).not.toBeNull();
    expect(remove.error).not.toBeNull();
  });

  it("is closed to anonymous callers", async () => {
    const { error } = await anonymousClient().from("profiles").select("id");

    expect(error).not.toBeNull();
  });

  it("rejects malformed usernames at the database level", async () => {
    const { error } = await adminClient()
      .from("profiles")
      .insert({ id: crypto.randomUUID(), username: "Bad Name" });

    expect(error).not.toBeNull();
  });
});
