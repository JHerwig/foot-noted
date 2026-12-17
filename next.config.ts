import type { NextConfig } from "next";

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
