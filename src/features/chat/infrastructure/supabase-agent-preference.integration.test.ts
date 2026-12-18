import { afterAll, describe, expect, it } from "vitest";
import { createSessionClient } from "@/features/auth";
import { signedInSessionConfig } from "@/test-support/session";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { createSupabaseAgentPreference } from "./supabase-agent-preference";

afterAll(async () => {
  await deleteCreatedUsers();
});

const admin = adminClient();
const preference = createSupabaseAgentPreference(admin);

describe("agent preference against a real Supabase", () => {
  it("is empty until the user chose and then follows the choice", async () => {
    const user = await createTestUser();

    expect(await preference.get(user.id)).toBeNull();
    await preference.set(user.id, "free-tier");
    expect(await preference.get(user.id)).toBe("free-tier");
    await preference.set(user.id, "claude");
    expect(await preference.get(user.id)).toBe("claude");
  });

  it("knows nothing of a user that does not exist", async () => {
    expect(await preference.get("00000000-0000-4000-8000-000000000000")).toBeNull();
  });

  it("only takes known agents", async () => {
    const user = await createTestUser();

    const { error } = await admin
      .from("profiles")
      .update({ preferred_agent: "openai" })
      .eq("id", user.id);

    expect(error).not.toBeNull();
  });

  it("cannot be set by the user through the Data API", async () => {
    const user = await createTestUser();
    const client = createSessionClient(await signedInSessionConfig(user));

    const { error } = await client
      .from("profiles")
      .update({ preferred_agent: "free-tier" })
      .eq("id", user.id);

    expect(error).not.toBeNull();
    expect(await preference.get(user.id)).toBeNull();
  });
});
