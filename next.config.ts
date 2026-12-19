import { validateProcessEnv } from "./src/shared/config/env";
import type { NextConfig } from "next";

validateProcessEnv();

const nextConfig: NextConfig = {
  // Repository rules live in CLAUDE.md; keep `next dev` from generating AGENTS.md.
  agentRules: false,
  // The dev indicator sits bottom left in `next dev` and its overlay swallows taps on the mobile
  // navigation (the more sheet trigger). Every corner collides with the app shell.
  devIndicators: false,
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
