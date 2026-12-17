import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import {
  adminClient,
  anonymousClient,
  deleteCreatedUsers,
  trackUser,
} from "@/test-support/supabase";
import { createSupabaseAccountGateway } from "./supabase-account-gateway";

afterAll(deleteCreatedUsers);

const gateway = createSupabaseAccountGateway(adminClient());
const GENEROUS_LIMIT = 100_000;

function newCredentials() {
  return { username: `r-${randomUUID().slice(0, 8)}`, password: `pw-${randomUUID()}` };
}

async function createAndTrack(credentials: { username: string; password: string }, max: number) {
  const outcome = await gateway.createAccount(credentials, max);
  if (outcome === "created") {
    const { data } = await adminClient()
      .from("profiles")
      .select("id")
      .eq("username", credentials.username)
      .single();
    if (data) trackUser(data.id);
  }
  return outcome;
}

describe("account gateway against a real Supabase", () => {
  it("creates the auth user and the profile together", async () => {
    const credentials = newCredentials();

    expect(await createAndTrack(credentials, GENEROUS_LIMIT)).toBe("created");

    const { data } = await adminClient()
      .from("profiles")
      .select("role")
      .eq("username", credentials.username)
      .single();
    expect(data?.role).toBe("user");
  });

  it("rejects a username that is taken", async () => {
    const credentials = newCredentials();
    await createAndTrack(credentials, GENEROUS_LIMIT);

    expect(
      await createAndTrack({ ...credentials, password: "another-pw-123" }, GENEROUS_LIMIT),
    ).toBe("username-taken");
  });

  it("refuses when the limit is reached and leaves no auth user behind", async () => {
    const credentials = newCredentials();

    expect(await createAndTrack(credentials, 0)).toBe("limit-reached");

    const { data } = await adminClient().auth.admin.listUsers({ perPage: 1000 });
    expect(data.users.some((user) => user.email === `${credentials.username}@users.invalid`)).toBe(
      false,
    );
  });

  it("lets at most one of several concurrent registrations take the last slot", async () => {
    const { count } = await adminClient()
      .from("profiles")
      .select("*", { count: "exact", head: true });
    const limit = (count ?? 0) + 1;

    const outcomes = await Promise.all(
      Array.from({ length: 4 }, () => createAndTrack(newCredentials(), limit)),
    );

    expect(outcomes.filter((outcome) => outcome === "created").length).toBeLessThanOrEqual(1);
    expect(outcomes.filter((outcome) => outcome === "limit-reached").length).toBeGreaterThanOrEqual(
      3,
    );
  });

  it("is not callable by users or anonymous callers", async () => {
    const { error } = await anonymousClient().rpc("create_profile_within_limit", {
      p_id: randomUUID(),
      p_username: "forged-user",
      p_max_accounts: GENEROUS_LIMIT,
    });

    expect(error).not.toBeNull();
  });

  it("is not reachable through the public signup endpoint", async () => {
    const credentials = newCredentials();

    const { error } = await anonymousClient().auth.signUp({
      email: `${credentials.username}@users.invalid`,
      password: credentials.password,
    });

    expect(error).not.toBeNull();
  });
});
