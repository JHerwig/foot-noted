import { afterAll, describe, expect, it } from "vitest";
import { adminClient, createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { loginIdentity } from "../domain/username";
import { createSupabasePasswordAuthenticator } from "./supabase-authenticator";
import { createSupabaseCredentialGateway, createSupabaseProfileGateway } from "./supabase-profile";
import type { CookieJar } from "./supabase-session-client";

afterAll(deleteCreatedUsers);

function config() {
  const store = new Map<string, string>();
  const cookies: CookieJar = {
    getAll: () => [...store].map(([name, value]) => ({ name, value })),
    setAll: (list) => {
      for (const { name, value, options } of list) {
        if (options.maxAge === 0 || value === "") store.delete(name);
        else store.set(name, value);
      }
    },
  };
  return {
    supabaseUrl: process.env.SUPABASE_URL ?? "",
    publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY ?? "",
    cookies,
    secure: false,
  };
}

async function signedIn(user: { username: string; password: string }) {
  const sessionConfig = config();
  const outcome = await createSupabasePasswordAuthenticator(sessionConfig).authenticate({
    email: loginIdentity(user.username),
    password: user.password,
  });
  expect(outcome).toBe("signed-in");
  return sessionConfig;
}

describe("profile gateway against a real Supabase", () => {
  it("reads and changes the own e-mail address", async () => {
    const user = await createTestUser();
    const gateway = createSupabaseProfileGateway(await signedIn(user));

    expect(await gateway.getDetails()).toEqual({ email: null, isProtected: false });
    expect(await gateway.updateEmail("me@example.com")).toBe("updated");
    expect(await gateway.getDetails()).toEqual({ email: "me@example.com", isProtected: false });
    expect(await gateway.updateEmail(null)).toBe("updated");
    expect((await gateway.getDetails())?.email).toBeNull();
  });

  it("reports a protected account", async () => {
    const user = await createTestUser({ isProtected: true });
    const gateway = createSupabaseProfileGateway(await signedIn(user));

    expect((await gateway.getDetails())?.isProtected).toBe(true);
  });

  it("is unavailable without a session", async () => {
    const gateway = createSupabaseProfileGateway(config());

    expect(await gateway.getDetails()).toBeNull();
    expect(await gateway.updateEmail("me@example.com")).toBe("unavailable");
  });

  it("refuses to change the e-mail address of a protected account in the database", async () => {
    const user = await createTestUser({ isProtected: true });
    const gateway = createSupabaseProfileGateway(await signedIn(user));

    expect(await gateway.updateEmail("me@example.com")).toBe("unavailable");

    const { data } = await adminClient()
      .from("profiles")
      .select("email")
      .eq("id", user.id)
      .single();
    expect(data?.email).toBeNull();
  });
});

describe("credential gateway against a real Supabase", () => {
  it("changes the password so that only the new one signs in", async () => {
    const user = await createTestUser();
    const sessionConfig = await signedIn(user);

    expect(
      await createSupabaseCredentialGateway(sessionConfig).changePassword("a-new-password"),
    ).toBe("changed");

    const authenticator = createSupabasePasswordAuthenticator(config());
    const email = loginIdentity(user.username);
    expect(await authenticator.authenticate({ email, password: user.password })).toBe(
      "invalid-credentials",
    );
    expect(await authenticator.authenticate({ email, password: "a-new-password" })).toBe(
      "signed-in",
    );
  });

  it("is refused for a protected account", async () => {
    const user = await createTestUser({ isProtected: true });
    const sessionConfig = await signedIn(user);

    expect(
      await createSupabaseCredentialGateway(sessionConfig).changePassword("a-new-password"),
    ).toBe("unavailable");
  });

  it("is unavailable without a session", async () => {
    expect(await createSupabaseCredentialGateway(config()).changePassword("a-new-password")).toBe(
      "unavailable",
    );
  });
});
