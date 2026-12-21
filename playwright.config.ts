import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
import { testDatabaseViolation } from "./scripts/lib/local-database.mjs";

// Specs that clean up after themselves talk to Supabase. `pnpm test:e2e` provides the settings of
// the local one (ADR 0015); .env.local only fills in what is still missing.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const remoteDatabase = testDatabaseViolation(process.env);
if (remoteDatabase) throw new Error(remoteDatabase);

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;
const BUILD_AND_START_TIMEOUT_MS = 180_000;
const E2E_RATE_LIMIT_SCALE = 1000;
// Long enough for the tests to see the progress of a question before its result replaces it.
const E2E_LLM_DELAY_MS = 1500;
// Measured in #218 against 2 (the default) and 4: 3 is as fast as 4 and leaves the app server room on a 4-core runner.
const CI_WORKERS = 3;
// A fixed secret, so that keys can be saved. It protects nothing: the keys are test strings.
const E2E_KEY_ENCRYPTION_SECRET = Buffer.alloc(32, 7).toString("base64");
const isCi = Boolean(process.env.CI);

// Specs without a responsive concern: forms and dialogs behave the same on every viewport, so
// a second run on mobile would only repeat the first. Specs with mobile paths (sheets, taps,
// touch targets) and mixed specs stay on both projects until their single cases are sorted.
const DESKTOP_ONLY_SPECS = [
  "**/register.spec.ts",
  "**/delete-account.spec.ts",
  "**/field-requirements.spec.ts",
  "**/login.spec.ts",
];

// Specs that change something shared by the whole database: the one demo notebook, or the access
// settings of the admin. They run alone, after all other
// specs and one after the other, because every admin of a parallel spec would see it (#258).
// The user list of the admin is paged, so the specs that look for their user in it belong here too:
// with more than one page of parallel test users, theirs would not be on the first page.
const SINGLETON_SPECS = [
  "demo-notebook",
  "demo-switch",
  "demo-admin-writes",
  "demo-delete",
  "access-settings",
  "admin-users",
  "protected-user",
].map((name) => `**/${name}.spec.ts`);

// Singleton specs that have a responsive concern and therefore also run on mobile.
const MOBILE_SINGLETON_SPECS = ["**/admin-users.spec.ts", "**/protected-user.spec.ts"];

// A project per spec and device, each one waiting for the one before, so that no two of them run together.
const singletonRuns = SINGLETON_SPECS.flatMap((spec) => [
  { spec, device: devices["Desktop Chrome"] },
  ...(MOBILE_SINGLETON_SPECS.includes(spec) ? [{ spec, device: devices["Pixel 7"] }] : []),
]);
const singletonProjects = singletonRuns.map(({ spec, device }, index) => ({
  name: `singleton-${index + 1}`,
  use: device,
  testMatch: spec,
  dependencies: index === 0 ? ["desktop", "mobile"] : [`singleton-${index}`],
}));

// The same for single cases of specs that otherwise have a responsive concern (#214). Each entry
// is the start of the title of a case, so a renamed case shows up as a case that runs on mobile
// again, never as one that silently disappears.
const DESKTOP_ONLY_CASES: Record<string, string[]> = {
  "auth.spec.ts": [
    "a protected page without a session",
    "empty and whitespace-only input",
    "non-empty input signs in",
    "the session cookie is HttpOnly",
  ],
  "notebooks.spec.ts": [
    "a new user sees the empty state",
    "an invalid name is explained and nothing is created",
    "something that is not an id is not found",
  ],
  "notebook-rename.spec.ts": ["a notebook can be renamed", "cancelling the dialog renames nothing"],
  "notebook-delete.spec.ts": [
    "a confirmed deletion removes the notebook",
    "cancelling or pressing Esc deletes nothing",
    "only the chosen notebook is deleted",
  ],
  "profile.spec.ts": ["the e-mail address can be saved", "the password changes only"],
  "sources-list.spec.ts": [
    "a status change appears without reloading",
    "a failed source is processed again",
    "the sources of another user are never shown",
  ],
  "sources-multi-upload.spec.ts": [
    "several selected PDFs",
    "a file that is no PDF is named",
    "a full storage stops the selection",
    "the button counts the files",
  ],
  "sources-upload.spec.ts": [
    "a PDF is uploaded and appears",
    "the used storage is shown and grows",
  ],
  "sources-delete.spec.ts": [
    "a confirmed deletion removes the source",
    "deleting a notebook leaves no file",
  ],
  "sources-notebook-storage.spec.ts": [
    "a notebook shows only its own storage",
    "the notebooks of another user",
  ],
  "chat-search.spec.ts": ["a source that is still processing is named"],
  "chat-search-groups.spec.ts": ["a failed source takes no part"],
  "theme.spec.ts": ["without a manual choice the app follows", "a manual choice survives a reload"],
};

const escapeRegExp = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
const desktopOnlyCases = Object.entries(DESKTOP_ONLY_CASES).flatMap(([file, titles]) =>
  titles.map((title) => new RegExp(`${escapeRegExp(file)}.* ${escapeRegExp(title)}`)),
);

export default defineConfig({
  testDir: "e2e",
  forbidOnly: isCi,
  workers: isCi ? CI_WORKERS : undefined,
  reporter: isCi ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: BASE_URL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"], testIgnore: SINGLETON_SPECS },
    {
      name: "mobile",
      use: devices["Pixel 7"],
      testIgnore: [...DESKTOP_ONLY_SPECS, ...SINGLETON_SPECS],
      grepInvert: desktopOnlyCases,
    },
    ...singletonProjects,
  ],
  webServer: {
    // The CI job builds in parallel to the database start, see ci.yml.
    command: isCi ? `pnpm start --port ${PORT}` : `pnpm build && pnpm start --port ${PORT}`,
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
