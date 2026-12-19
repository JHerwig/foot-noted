import { afterAll, describe, expect, it } from "vitest";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { createSupabaseAccountRemovalGateway } from "./supabase-account-removal";
import { createSupabaseAccountGateway } from "./supabase-account-gateway";

afterAll(deleteCreatedUsers);

const gateway = createSupabaseAccountRemovalGateway(adminClient());

async function profileExists(id: string) {
  const { data } = await adminClient().from("profiles").select("id").eq("id", id).maybeSingle();
  return data !== null;
}

describe("account removal against a real Supabase", () => {
  it("deletes the auth user together with the profile", async () => {
    const user = await createTestUser();

    expect(await gateway.deleteAccount(user.id)).toBe("deleted");

    expect(await profileExists(user.id)).toBe(false);
    const { data } = await adminClient().auth.admin.getUserById(user.id);
    expect(data.user).toBeNull();
  });

  it("refuses a protected account", async () => {
    const user = await createTestUser({ isProtected: true });

    expect(await gateway.deleteAccount(user.id)).toBe("unavailable");

    expect(await profileExists(user.id)).toBe(true);
  });

  it("refuses an admin", async () => {
    const user = await createTestUser({ role: "admin" });

    expect(await gateway.deleteAccount(user.id)).toBe("unavailable");

    expect(await profileExists(user.id)).toBe(true);
  });

  it("frees the username for a new registration", async () => {
    const accounts = createSupabaseAccountGateway(adminClient());
    const user = await createTestUser();
    const credentials = { username: user.username, password: "another-password" };
    const generousLimit = 100_000;

    expect(await accounts.createAccount(credentials, generousLimit)).toBe("username-taken");
    await gateway.deleteAccount(user.id);

    expect(await accounts.createAccount(credentials, generousLimit)).toBe("created");
    const { data } = await adminClient()
      .from("profiles")
      .select("id")
      .eq("username", user.username)
      .single();
    if (data) await gateway.deleteAccount(data.id);
  });
});
