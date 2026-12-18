import { describe, expect, it } from "vitest";
import { createSupabaseSessionGateway, type CookieJar } from "./supabase-session-gateway";

type StoredCookie = { name: string; value: string; options: Record<string, unknown> };

function inMemoryJar() {
  const store = new Map<string, StoredCookie>();
  const jar: CookieJar = {
    getAll: () => [...store.values()].map(({ name, value }) => ({ name, value })),
    setAll: (cookies) => {
      for (const { name, value, options } of cookies) {
        const expired = options.maxAge === 0 || value === "";
        if (expired) store.delete(name);
        else store.set(name, { name, value, options: { ...options } });
      }
    },
  };
  return { jar, store };
}

function gatewayWith(secure: boolean) {
  const { jar, store } = inMemoryJar();
  const gateway = createSupabaseSessionGateway({
    supabaseUrl: process.env.SUPABASE_URL ?? "",
    publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY ?? "",
    cookies: jar,
    secure,
  });
  return { gateway, store };
}

const placeholder = {
  email: process.env.PLACEHOLDER_USER_EMAIL ?? "",
  password: process.env.PLACEHOLDER_USER_PASSWORD ?? "",
};

describe("supabase session gateway", () => {
  it("creates a session whose cookies are HttpOnly, SameSite=Lax and Secure over HTTPS", async () => {
    const { gateway, store } = gatewayWith(true);

    expect(await gateway.signIn(placeholder)).toEqual({ ok: true });

    expect(store.size).toBeGreaterThan(0);
    for (const { options } of store.values()) {
      expect(options).toMatchObject({ httpOnly: true, sameSite: "lax", secure: true });
    }
    expect(await gateway.getVerifiedUserId()).toEqual(expect.any(String));
  });

  it("does not mark cookies Secure over plain HTTP", async () => {
    const { gateway, store } = gatewayWith(false);

    await gateway.signIn(placeholder);

    for (const { options } of store.values()) expect(options).toMatchObject({ secure: false });
  });

  it("rejects wrong credentials without creating a session", async () => {
    const { gateway, store } = gatewayWith(true);

    const outcome = await gateway.signIn({ ...placeholder, password: "definitely-not-it-123" });

    expect(outcome).toEqual({ ok: false });
    expect(store.size).toBe(0);
  });

  it("knows no user without a session", async () => {
    const { gateway } = gatewayWith(true);

    expect(await gateway.getVerifiedUserId()).toBeNull();
  });

  it("ends the session on sign out and removes the cookies", async () => {
    const { gateway, store } = gatewayWith(true);
    await gateway.signIn(placeholder);

    await gateway.signOut();

    expect(store.size).toBe(0);
    expect(await gateway.getVerifiedUserId()).toBeNull();
  });
});
