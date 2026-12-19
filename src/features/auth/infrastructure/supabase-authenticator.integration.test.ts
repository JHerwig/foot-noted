import { afterAll, describe, expect, it } from "vitest";
import { loginIdentity } from "../domain/username";
import {
  adminClient,
  createTestUser,
  deleteCreatedUsers,
  trackUser,
} from "@/test-support/supabase";
import {
  createSupabasePasswordAuthenticator,
  createSupabaseUserGateway,
} from "./supabase-authenticator";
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

describe("password authenticator", () => {
  it("signs in with the right password", async () => {
    const user = await createTestUser();

    const outcome = await createSupabasePasswordAuthenticator(config()).authenticate({
      email: loginIdentity(user.username),
      password: user.password,
    });

    expect(outcome).toBe("signed-in");
  });

  it("answers wrong password and unknown user the same way", async () => {
    const user = await createTestUser();
    const authenticator = createSupabasePasswordAuthenticator(config());

    const wrongPassword = await authenticator.authenticate({
      email: loginIdentity(user.username),
      password: "definitely-wrong-pw",
    });
    const unknownUser = await authenticator.authenticate({
      email: loginIdentity("nobody-by-that-name"),
      password: "definitely-wrong-pw",
    });

    expect(wrongPassword).toBe("invalid-credentials");
    expect(unknownUser).toBe("invalid-credentials");
  });

  it("is unavailable when the auth server cannot be reached", async () => {
    const outcome = await createSupabasePasswordAuthenticator({
      ...config(),
      supabaseUrl: "http://127.0.0.1:1",
    }).authenticate({ email: "x@users.invalid", password: "pw" });

    expect(outcome).toBe("unavailable");
  });
});

describe("user gateway", () => {
  it("returns id, username and role of the signed-in user", async () => {
    const admin = await createTestUser({ role: "admin" });
    const sessionConfig = config();
    await createSupabasePasswordAuthenticator(sessionConfig).authenticate({
      email: loginIdentity(admin.username),
      password: admin.password,
    });

    expect(await createSupabaseUserGateway(sessionConfig).getCurrentUser()).toEqual({
      id: admin.id,
      username: admin.username,
      role: "admin",
    });
  });

  it("returns null without a session", async () => {
    expect(await createSupabaseUserGateway(config()).getCurrentUser()).toBeNull();
  });

  it("returns null for an account without a profile", async () => {
    const { data } = await adminClient().auth.admin.createUser({
      email: loginIdentity(`np-${crypto.randomUUID().slice(0, 8)}`),
      password: "pw-without-profile-1",
      email_confirm: true,
    });
    trackUser(data.user?.id ?? "");
    const sessionConfig = config();
    await createSupabasePasswordAuthenticator(sessionConfig).authenticate({
      email: data.user?.email ?? "",
      password: "pw-without-profile-1",
    });

    expect(await createSupabaseUserGateway(sessionConfig).getCurrentUser()).toBeNull();
  });
});
