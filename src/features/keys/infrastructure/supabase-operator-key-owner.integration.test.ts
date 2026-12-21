import { afterAll, describe, expect, it } from "vitest";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { createSupabaseOperatorKeyOwner } from "./supabase-operator-key-owner";

afterAll(async () => {
  await deleteCreatedUsers();
});

describe("the owner of the key of the operator against a real Supabase", () => {
  it("is an admin account", async () => {
    await createTestUser({ role: "admin" });

    const id = await createSupabaseOperatorKeyOwner(adminClient()).findId();

    const { data } = await adminClient().from("profiles").select("role").eq("id", id).single();
    expect(data?.role).toBe("admin");
  });
});
