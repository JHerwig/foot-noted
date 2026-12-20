// Usage: node scripts/with-local-database.mjs <vitest|playwright> [arguments]
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { runWithLocalStack } from "./lib/local-stack.mjs";

const fromRoot = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

const TEST_RUNNERS = {
  vitest: fromRoot("node_modules/vitest/vitest.mjs"),
  playwright: fromRoot("node_modules/@playwright/test/cli.js"),
};
const SUPABASE_CLI = fromRoot("node_modules/supabase/dist/supabase.js");
const SEED_SCRIPT = fromRoot("scripts/seed-e2e-user.mjs");

const node = (args, options) => spawnSync(process.execPath, args, { stdio: "inherit", ...options });
const supabase = (args, options) => node([SUPABASE_CLI, ...args], options);

const stack = {
  status() {
    const result = supabase(["status", "-o", "json"], { stdio: "pipe", encoding: "utf8" });
    return result.status === 0 ? JSON.parse(result.stdout) : undefined;
  },
  dockerReachable: () => spawnSync("docker", ["info"], { stdio: "ignore" }).status === 0,
  start: () => supabase(["start"]).status === 0,
  stop: () => void supabase(["stop"]),
  seedAccount: (env) =>
    node(["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", SEED_SCRIPT], { env }).status === 0,
};

const [runnerName, ...args] = process.argv.slice(2);

function run(env) {
  const child = spawn(process.execPath, [TEST_RUNNERS[runnerName], ...args], {
    stdio: "inherit",
    env,
  });
  return new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

// Ctrl+C reaches the child processes too. This process stays alive to stop what it has started.
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => {});

try {
  process.exitCode = await runWithLocalStack({ env: process.env, stack, run });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
