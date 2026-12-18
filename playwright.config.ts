import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Specs that clean up after themselves talk to Supabase, locally with the settings of .env.local.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;
const BUILD_AND_START_TIMEOUT_MS = 180_000;
const E2E_RATE_LIMIT_SCALE = 1000;
// Long enough for the tests to see the progress of a question before its result replaces it.
const E2E_LLM_DELAY_MS = 1500;
// A fixed secret, so that keys can be saved. It protects nothing: the keys are test strings.
const E2E_KEY_ENCRYPTION_SECRET = Buffer.alloc(32, 7).toString("base64");
const isCi = Boolean(process.env.CI);

export default defineConfig({
  testDir: "e2e",
  forbidOnly: isCi,
  reporter: isCi ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: BASE_URL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "mobile", use: devices["Pixel 7"] },
  ],
  webServer: {
    command: `pnpm build && pnpm start --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: !isCi,
    // The suite signs in far more often from one IP than the real limits allow.
    env: {
      RATE_LIMIT_SCALE: String(E2E_RATE_LIMIT_SCALE),
      KEY_ENCRYPTION_SECRET: E2E_KEY_ENCRYPTION_SECRET,
      LLM_PROVIDER: "fake",
      LLM_FAKE_DELAY_MS: String(E2E_LLM_DELAY_MS),
    },
    timeout: BUILD_AND_START_TIMEOUT_MS,
  },
});
