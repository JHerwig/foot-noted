import { afterAll, afterEach, describe, expect, it } from "vitest";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { emptySessionConfig, signedInSessionConfig } from "@/test-support/session";
import { createSupabaseSharedDemoGateway } from "./supabase-shared-demo";

afterAll(deleteCreatedUsers);

const admin = adminClient();

// There is at most one shared demo in the whole database, so each test starts without one.
afterEach(async () => {
  const { error } = await admin.from("notebooks").delete().eq("demo_kind", "shared");
  if (error) throw error;
});

async function gatewayFor(user: Awaited<ReturnType<typeof createTestUser>>) {
  return createSupabaseSharedDemoGateway(await signedInSessionConfig(user));
}

describe("the shared demo against a real Supabase", () => {
  it("is created empty and called Demo for an admin, who owns it", async () => {
    const user = await createTestUser({ role: "admin" });

    const outcome = await (await gatewayFor(user)).create();

    expect(outcome.status).toBe("created");
    const { data } = await admin
      .from("notebooks")
      .select("name, owner_id, demo_kind, sources(count)")
      .eq("demo_kind", "shared")
      .single();
    expect(data).toMatchObject({
      name: "Demo",
      owner_id: user.id,
      demo_kind: "shared",
      sources: [{ count: 0 }],
    });
    expect(outcome).toEqual({ status: "created", notebookId: expect.any(String) });
  });

  it("is not created a second time, not even by another admin", async () => {
    const first = await createTestUser({ role: "admin" });
    const second = await createTestUser({ role: "admin" });
    await (await gatewayFor(first)).create();

    expect(await (await gatewayFor(second)).create()).toEqual({ status: "exists" });
    expect(await (await gatewayFor(first)).create()).toEqual({ status: "exists" });
  });

  it("is not created for an ordinary user", async () => {
    const user = await createTestUser();

    expect(await (await gatewayFor(user)).create()).toEqual({ status: "forbidden" });
    const { data } = await admin.from("notebooks").select("id").eq("demo_kind", "shared");
    expect(data).toHaveLength(0);
  });

  it.each([
    ["an admin", { role: "admin" as const }],
    ["an ordinary user", {}],
  ])("is reported to exist, and not before, for %s", async (_label, options) => {
    const owner = await createTestUser({ role: "admin" });
    const reader = await gatewayFor(await createTestUser(options));
    expect(await reader.exists()).toBe(false);

    await (await gatewayFor(owner)).create();

    expect(await reader.exists()).toBe(true);
  });

  it("is not reported without a session", async () => {
    const gateway = createSupabaseSharedDemoGateway(emptySessionConfig());

    await expect(gateway.exists()).rejects.toThrow();
  });
});
