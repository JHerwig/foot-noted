import { afterAll, describe, expect, it } from "vitest";
import { createSessionClient } from "@/features/auth";
import { signedInSessionConfig } from "@/test-support/session";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { createSupabaseOperatorAccess } from "./supabase-operator-access";

afterAll(async () => {
  await deleteCreatedUsers();
});

const access = createSupabaseOperatorAccess(adminClient());

describe("operator key approval against a real Supabase", () => {
  it("is not given by default and can be given and withdrawn", async () => {
    const user = await createTestUser();

    expect(await access.isApproved(user.id)).toBe(false);
    await access.setApproved(user.id, true);
    expect(await access.isApproved(user.id)).toBe(true);
    await access.setApproved(user.id, false);
    expect(await access.isApproved(user.id)).toBe(false);
  });

  it("knows nothing of a user that does not exist", async () => {
    expect(await access.isApproved("00000000-0000-4000-8000-000000000000")).toBe(false);
  });

  it("cannot be given by the user through the Data API", async () => {
    const user = await createTestUser();
    const client = createSessionClient(await signedInSessionConfig(user));

    const { error } = await client
      .from("profiles")
      .update({ operator_key_approved: true })
      .eq("id", user.id);

    expect(error).not.toBeNull();
    expect(await access.isApproved(user.id)).toBe(false);
  });
});
