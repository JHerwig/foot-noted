// Usage: node scripts/seed-local.mjs <admin|e2e>
// Runs a seed script against the local Supabase, even if .env.local points to the cloud.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { localSeedEnv } from "./lib/local-seed.mjs";

const fromRoot = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

const SEED_SCRIPTS = {
  admin: fromRoot("scripts/seed-admin.mjs"),
  e2e: fromRoot("scripts/seed-e2e-user.mjs"),
};
const SUPABASE_CLI = fromRoot("node_modules/supabase/dist/supabase.js");
const NODE_FLAGS = ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON"];

function localStatus() {
  const result = spawnSync(process.execPath, [SUPABASE_CLI, "status", "-o", "json"], {
    stdio: ["ignore", "pipe", "ignore"],
    encoding: "utf8",
  });
  return result.status === 0 ? JSON.parse(result.stdout) : undefined;
}

const script = SEED_SCRIPTS[process.argv[2]];
try {
  if (!script) throw new Error(`Usage: seed-local.mjs <${Object.keys(SEED_SCRIPTS).join("|")}>`);
  const env = localSeedEnv({
    env: process.env,
    status: process.env.CI ? undefined : localStatus(),
  });
  process.exitCode = spawnSync(process.execPath, [...NODE_FLAGS, script], {
    stdio: "inherit",
    env,
  }).status;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
