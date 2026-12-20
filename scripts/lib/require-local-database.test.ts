import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

const VITEST = "node_modules/vitest/vitest.mjs";
const LOCAL_DATABASE = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

// Starts the real integration project without the wrapper, as `vitest` called directly would.
function runIntegrationTests(env: Record<string, string>) {
  return spawnSync(process.execPath, [VITEST, "run", "--project", "integration"], {
    env: { ...process.env, ...env },
    encoding: "utf8",
  });
}

describe("integration tests without the override", () => {
  it.each([
    { SUPABASE_URL: "https://cloud-project.supabase.invalid", DATABASE_URL: LOCAL_DATABASE },
    {
      SUPABASE_URL: "http://127.0.0.1:54321",
      DATABASE_URL: "postgresql://user:pw@cloud-project.supabase.invalid:6543/postgres",
    },
  ])(
    "refuse a remote database: %j",
    (env) => {
      const result = runIntegrationTests(env);
      const output = result.stdout + result.stderr;

      expect(result.status).not.toBe(0);
      expect(output).toContain("only run against a local database");
      expect(output).not.toContain("cloud-project");
    },
    60_000,
  );
});
