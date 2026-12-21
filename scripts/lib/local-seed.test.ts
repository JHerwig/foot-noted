import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { localSeedEnv } from "./local-seed.mjs";

const STATUS = {
  API_URL: "http://127.0.0.1:54321",
  DB_URL: "postgresql://127.0.0.1:54322/postgres",
  PUBLISHABLE_KEY: "public",
  SECRET_KEY: "secret",
};
const CLOUD_ENV = {
  SUPABASE_URL: "https://abc.supabase.co",
  SUPABASE_SECRET_KEY: "cloud-secret",
  ADMIN_USERNAME: "admin",
};

describe("localSeedEnv", () => {
  it("replaces a remote database with the local Supabase", () => {
    const env = localSeedEnv({ env: CLOUD_ENV, status: STATUS });

    expect(env).toMatchObject({
      SUPABASE_URL: STATUS.API_URL,
      SUPABASE_SECRET_KEY: "secret",
      ADMIN_USERNAME: "admin",
    });
  });

  it("refuses to seed when the local Supabase is not running", () => {
    expect(() => localSeedEnv({ env: CLOUD_ENV, status: undefined })).toThrow(/pnpm db:start/);
  });

  it("keeps the environment in CI, where the workflow provides the local database", () => {
    const env = { ...CLOUD_ENV, CI: "true" };

    expect(localSeedEnv({ env, status: undefined })).toBe(env);
  });
});

describe("seed scripts", () => {
  const run = (script: string, url: string) =>
    spawnSync(process.execPath, [fileURLToPath(new URL(`../${script}`, import.meta.url))], {
      encoding: "utf8",
      env: {
        ...process.env,
        SUPABASE_URL: url,
        SUPABASE_SECRET_KEY: "secret",
        ADMIN_USERNAME: "admin",
        ADMIN_PASSWORD: "a-long-enough-password",
      },
    });

  it("seed-admin refuses a remote database before it writes anything", () => {
    const result = run("seed-admin.mjs", "https://abc.supabase.co");

    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/does not point to a local database/);
  });

  it("seed-e2e-user refuses a remote database", () => {
    const result = run("seed-e2e-user.mjs", "https://abc.supabase.co");

    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/does not point to a local database/);
  });
});
