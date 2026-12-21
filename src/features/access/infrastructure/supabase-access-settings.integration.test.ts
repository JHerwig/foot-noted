import { afterAll, afterEach, describe, expect, it } from "vitest";
import { createSessionClient } from "@/features/auth";
import { signedInSessionConfig } from "@/test-support/session";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { DEFAULT_ACCESS_SETTINGS } from "../domain/access";
import { createSupabaseAccessSettings } from "./supabase-access-settings";

afterAll(async () => {
  await deleteCreatedUsers();
});

// The settings are shared by every test run, so each test puts them back.
afterEach(async () => {
  const store = createSupabaseAccessSettings(adminClient());
  for (const [access, scope] of Object.entries(DEFAULT_ACCESS_SETTINGS)) {
    await store.setScope(access as keyof typeof DEFAULT_ACCESS_SETTINGS, scope);
  }
});

async function storeOf(role: "user" | "admin") {
  const user = await createTestUser({ role });
  return createSupabaseAccessSettings(createSessionClient(await signedInSessionConfig(user)));
}

describe("access settings against a real Supabase", () => {
  it("starts with Cloudflare and Groq open to all and the key of the operator by approval", async () => {
    expect(await createSupabaseAccessSettings(adminClient()).read()).toEqual(
      DEFAULT_ACCESS_SETTINGS,
    );
  });

  it("can be read by every signed-in user", async () => {
    expect(await (await storeOf("user")).read()).toEqual(DEFAULT_ACCESS_SETTINGS);
  });

  it("is changed by an admin and then read by everybody", async () => {
    expect(await (await storeOf("admin")).setScope("groq", "approved")).toBe("changed");

    expect((await (await storeOf("user")).read()).groq).toBe("approved");
  });

  it("is not changed by a normal user, through the Data API", async () => {
    expect(await (await storeOf("user")).setScope("operator", "all")).toBe("denied");

    expect((await createSupabaseAccessSettings(adminClient()).read()).operator).toBe("approved");
  });

  it("is not readable or changeable without a session", async () => {
    const { anonymousClient } = await import("@/test-support/supabase");
    const anonymous = createSupabaseAccessSettings(anonymousClient());

    await expect(anonymous.read()).rejects.toThrow();
    await expect(anonymous.setScope("groq", "approved")).rejects.toThrow();
  });

  it("accepts neither an unknown access nor an unknown scope", async () => {
    const { error: access } = await adminClient()
      .from("access_settings")
      .insert({ access: "openai", scope: "all" });
    const { error: scope } = await adminClient()
      .from("access_settings")
      .update({ scope: "everybody" })
      .eq("access", "groq");

    expect(access).not.toBeNull();
    expect(scope).not.toBeNull();
  });
});
