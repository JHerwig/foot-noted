import { validateProcessEnv } from "./src/shared/config/env";
import type { NextConfig } from "next";

validateProcessEnv();

const nextConfig: NextConfig = {
  // Repository rules live in CLAUDE.md; keep `next dev` from generating AGENTS.md.
  agentRules: false,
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
