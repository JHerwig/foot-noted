import { parseDevOriginsEnv, validateProcessEnv } from "./src/shared/config/env";
import type { NextConfig } from "next";

validateProcessEnv();

const nextConfig: NextConfig = {
  allowedDevOrigins: parseDevOriginsEnv(process.env).DEV_ALLOWED_ORIGINS,
  // Repository rules live in CLAUDE.md; keep `next dev` from generating AGENTS.md.
  agentRules: false,
  // The extraction worker is started as its own process, so the file tracer never sees it.
  // It is bundled with pdfjs-dist beforehand (scripts/build-extract-worker.mjs).
  outputFileTracingIncludes: {
    "/about": ["./.generated/about.json"],
    "/notebooks/[notebookId]": ["./.generated/extract-worker.mjs"],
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
