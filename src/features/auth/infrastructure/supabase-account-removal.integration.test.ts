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

  it("frees the slot for a new registration", async () => {
    const accounts = createSupabaseAccountGateway(adminClient());
    const { count } = await adminClient()
      .from("profiles")
      .select("*", { count: "exact", head: true });
    const limit = (count ?? 0) + 1;
    const user = await createTestUser();

    const full = await accounts.createAccount(
      { username: "slot-check-a", password: "slot-check-pw" },
      limit,
    );
    expect(full).toBe("limit-reached");

    await gateway.deleteAccount(user.id);

    const again = await accounts.createAccount(
      { username: "slot-check-b", password: "slot-check-pw" },
      limit,
    );
    expect(again).toBe("created");
    const { data } = await adminClient()
      .from("profiles")
      .select("id")
      .eq("username", "slot-check-b")
      .single();
    if (data) await gateway.deleteAccount(data.id);
  });
});
