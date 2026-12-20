import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
import { localDatabaseViolation } from "./scripts/lib/local-database.mjs";

// Specs that clean up after themselves talk to Supabase, locally with the settings of .env.local.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const remoteDatabase = localDatabaseViolation(process.env.SUPABASE_URL);
if (remoteDatabase) throw new Error(remoteDatabase);

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;
const BUILD_AND_START_TIMEOUT_MS = 180_000;
const E2E_RATE_LIMIT_SCALE = 1000;
// Long enough for the tests to see the progress of a question before its result replaces it.
const E2E_LLM_DELAY_MS = 1500;
// Measured in #218 against 2 (the default) and 4: 3 is as fast as 4 and leaves the app server room on a 4-core runner.
const CI_WORKERS = 3;
const isCi = Boolean(process.env.CI);

// Specs without a responsive concern: forms and dialogs behave the same on every viewport, so
// a second run on mobile would only repeat the first. Specs with mobile paths (sheets, taps,
// touch targets) and mixed specs stay on both projects until their single cases are sorted.
const DESKTOP_ONLY_SPECS = [
  "**/register.spec.ts",
  "**/delete-account.spec.ts",
  "**/field-requirements.spec.ts",
];

export default defineConfig({
  testDir: "e2e",
  forbidOnly: isCi,
  workers: isCi ? CI_WORKERS : undefined,
  reporter: isCi ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: BASE_URL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "mobile", use: devices["Pixel 7"], testIgnore: DESKTOP_ONLY_SPECS },
  ],
  webServer: {
    // The CI job builds in parallel to the database start, see ci.yml.
    command: isCi ? `pnpm start --port ${PORT}` : `pnpm build && pnpm start --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: !isCi,
    // The suite signs in far more often from one IP than the real limits allow.
    env: {
      RATE_LIMIT_SCALE: String(E2E_RATE_LIMIT_SCALE),
      LLM_PROVIDER: "fake",
      LLM_FAKE_DELAY_MS: String(E2E_LLM_DELAY_MS),
    },
    timeout: BUILD_AND_START_TIMEOUT_MS,
  },
});
