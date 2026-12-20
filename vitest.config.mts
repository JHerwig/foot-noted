import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Locally the integration tests read their connection settings from .env.local, in CI they come
// from the job environment. Existing variables are not overridden.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const FULL_COVERAGE = { lines: 100, branches: 100, functions: 100, statements: 100 };

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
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
        // React components (.tsx) are not included at all: rendering and interaction are
        // verified end to end with Playwright. Logic worth unit testing lives in .ts files.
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
