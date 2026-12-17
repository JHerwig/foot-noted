import { validateProcessEnv } from "./src/shared/config/env";
import type { NextConfig } from "next";

validateProcessEnv();

const nextConfig: NextConfig = {
  // Repository rules live in CLAUDE.md; keep `next dev` from generating AGENTS.md.
  agentRules: false,
  // The extraction worker is started as its own process, so the file tracer never sees it.
  outputFileTracingIncludes: {
    // The demo notebook extracts its documents in the same way.
    "/notebooks": [
      "./src/features/sources/infrastructure/extract-worker.ts",
      "./node_modules/pdfjs-dist/legacy/build/**",
    ],
    "/notebooks/[notebookId]": [
      "./src/features/sources/infrastructure/extract-worker.ts",
      "./node_modules/pdfjs-dist/legacy/build/**",
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
