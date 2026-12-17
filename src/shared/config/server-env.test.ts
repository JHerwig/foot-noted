import { afterEach, describe, expect, it, vi } from "vitest";

describe("getServerEnv", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("parses the process environment once and reuses the result", async () => {
    vi.stubEnv("SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "publishable-key");
    vi.stubEnv("SUPABASE_SECRET_KEY", "secret-key");
    vi.stubEnv("DATABASE_URL", "postgresql://u:p@127.0.0.1:54322/postgres");
    const { getServerEnv } = await import("./server-env");

    expect(getServerEnv()).toBe(getServerEnv());
  });
});

describe("validateProcessEnv", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("throws when a required variable is missing", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    const { validateProcessEnv } = await import("./env");

    expect(() => validateProcessEnv()).toThrow("SUPABASE_URL");
  });
});
