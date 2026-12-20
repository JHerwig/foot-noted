import { describe, expect, it } from "vitest";
import { supabaseEnv } from "./supabase-env.mjs";

const URLS = { API_URL: "http://127.0.0.1:54321", DB_URL: "postgresql://127.0.0.1:54322/x" };

describe("supabaseEnv", () => {
  it.each([
    { PUBLISHABLE_KEY: "public", SECRET_KEY: "secret" },
    { ANON_KEY: "public", SERVICE_ROLE_KEY: "secret" },
  ])("maps the status with the keys %j", (keys) => {
    expect(supabaseEnv({ ...URLS, ...keys })).toEqual({
      SUPABASE_URL: URLS.API_URL,
      SUPABASE_PUBLISHABLE_KEY: "public",
      SUPABASE_SECRET_KEY: "secret",
      DATABASE_URL: URLS.DB_URL,
    });
  });

  it("names the value that is missing", () => {
    expect(() => supabaseEnv({ ...URLS, PUBLISHABLE_KEY: "public" })).toThrow(
      "SUPABASE_SECRET_KEY",
    );
  });
});
