import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import { createTypeScriptImportResolver } from "eslint-import-resolver-typescript";
import { importX } from "eslint-plugin-import-x";

const frameworkAndSdkImports = {
  group: [
    "next",
    "next/**",
    "@supabase/**",
    "drizzle-orm",
    "drizzle-orm/**",
    "postgres",
    "@anthropic-ai/**",
    "groq-sdk",
    "openai",
    "cloudflare",
    "ai",
    "@ai-sdk/**",
  ],
  message: "Domain and use cases must not depend on frameworks, databases or LLM SDKs.",
};

export default defineConfig([
  ...nextCoreWebVitals,
  ...nextTypescript,
  globalIgnores([
    ".next/**",
    ".generated/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
    "ignored/**",
    ".claude/**",
    ".agents/**",
    ".continue/**",
  ]),
  {
    plugins: { "import-x": importX },
    settings: {
      "import-x/resolver-next": [createTypeScriptImportResolver()],
      "import-x/extensions": [".ts", ".tsx", ".js", ".jsx", ".mjs"],
      "import-x/parsers": { "@typescript-eslint/parser": [".ts", ".tsx"] },
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "import-x/no-cycle": "error",
    },
  },
  {
    files: ["src/features/*/domain/**", "src/features/*/application/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [frameworkAndSdkImports] }],
    },
  },
  {
    files: ["src/shared/**"],
    rules: {
      "import-x/no-restricted-paths": [
        "error",
        {
          zones: [
            {
              target: "./src/shared",
              from: "./src/features",
              message: "shared/ must not import from features.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/**"],
    ignores: ["src/shared/config/**", "src/**/*.test.ts", "src/test-support/**"],
    rules: {
      "no-restricted-properties": [
        "error",
        {
          object: "process",
          property: "env",
          message: "Read environment variables through @/shared/config.",
        },
      ],
    },
  },
  prettier,
]);
