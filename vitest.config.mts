import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

// Existing variables are not overridden: locally `pnpm test` provides the connection settings of the
// local Supabase (ADR 0015), in CI they come from the job environment.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const FULL_COVERAGE = { lines: 100, branches: 100, functions: 100, statements: 100 };

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@lib": fileURLToPath(new URL("./src/app/_lib", import.meta.url)),
      // Next.js resolves this marker itself; outside of Next.js it would throw on import.
      "server-only": fileURLToPath(new URL("./vitest.server-only.mts", import.meta.url)),
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
          exclude: ["src/**/*.integration.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          include: ["src/**/*.integration.test.ts"],
          // The files share one database. Tests that count rows (the account limit) would
          // otherwise see accounts that other files create and delete at the same time.
          fileParallelism: false,
          globalSetup: ["./scripts/lib/require-local-database.mjs"],
        },
      },
      {
        // Components run in a real Chromium without Next.js, a server or a database (ADR 0014).
        // The stylesheet is processed by the Vite plugin, because the Turbopack plugin only runs
        // inside Next.js.
        extends: true,
        plugins: [tailwindcss()],
        resolve: {
          alias: {
            "next/link": fileURLToPath(
              new URL("./src/test-support/next/link.tsx", import.meta.url),
            ),
            "next/navigation": fileURLToPath(
              new URL("./src/test-support/next/navigation.ts", import.meta.url),
            ),
          },
        },
        test: {
          name: "components",
          include: ["src/**/*.browser.test.tsx"],
          browser: {
            enabled: true,
            provider: playwright(),
            headless: true,
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
    passWithNoTests: true,
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: [
        "src/**/*.test.ts",
        // Type declarations contain no executable code.
        "src/**/*.d.ts",
        // Helpers for the integration tests.
        "src/test-support/**",
        // Hooks wrap browser APIs (MutationObserver, matchMedia, localStorage). They are verified
        // end to end with Playwright; the pure logic they use lives in separately tested modules.
        "src/**/use-*.ts",
        // Next.js delivery code (routes, actions, proxy) is covered by the integration and E2E tests.
        "src/app/**",
        "src/proxy.ts",
        // Runs in its own Node process, where the coverage of this process cannot see it. The
        // integration tests of pdf-extractor.ts exercise it with real PDFs.
        "src/features/sources/infrastructure/extract-worker.ts",
        // React components (.tsx) are not included at all: rendering and interaction are covered
        // by the component tests and Playwright, not measured. Logic worth unit testing lives in
        // .ts files.
      ],
      thresholds: {
        lines: 90,
        branches: 85,
        "src/features/*/domain/**": FULL_COVERAGE,
        "src/features/*/application/**": FULL_COVERAGE,
      },
    },
  },
});
