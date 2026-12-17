import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Specs that clean up after themselves talk to Supabase, locally with the settings of .env.local.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;
const BUILD_AND_START_TIMEOUT_MS = 180_000;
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
    timeout: BUILD_AND_START_TIMEOUT_MS,
  },
});
