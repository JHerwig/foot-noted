import { z } from "zod";

const requiredString = z.string().trim().min(1);

const serverEnvSchema = z.object({
  SUPABASE_URL: z.url({ protocol: /^https?$/ }),
  SUPABASE_PUBLISHABLE_KEY: requiredString,
  SUPABASE_SECRET_KEY: requiredString,
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

const DEFAULT_MAX_ACCOUNTS = 10;

// Kept apart from the server schema: it has a default, so it is never reported as missing.
const registrationEnvSchema = z.object({
  MAX_ACCOUNTS: z.coerce.number().int().min(1).default(DEFAULT_MAX_ACCOUNTS),
});

// Multiplies the rate limits. Only the test setups raise it, because the E2E suite signs in far
// more often from one IP than a person would.
const rateLimitEnvSchema = z.object({
  RATE_LIMIT_SCALE: z.coerce.number().int().min(1).default(1),
});

// Hosts besides localhost that may load the dev server, e.g. the LAN address used by an emulator.
// Without them Next blocks the dev resources of that origin and the page is never hydrated.
// Bare hostnames only: a scheme or a port would silently never match.
const HOSTNAME_PATTERN = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i;

const devOriginsEnvSchema = z.object({
  DEV_ALLOWED_ORIGINS: z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(",")
        .map((host) => host.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.string().regex(HOSTNAME_PATTERN))),
});

const DEFAULT_MAX_FILE_MB = 20;
const DEFAULT_MAX_PAGES = 300;
const DEFAULT_MAX_USER_STORAGE_MB = 100;

const positiveInt = (fallback: number) => z.coerce.number().int().min(1).default(fallback);

// Limits for uploaded PDFs (docs/features.md, F3). The bucket enforces its own ceiling on the
// file size, so a value above it needs a migration as well.
const uploadLimitsEnvSchema = z.object({
  MAX_FILE_MB: positiveInt(DEFAULT_MAX_FILE_MB),
  MAX_PAGES: positiveInt(DEFAULT_MAX_PAGES),
  MAX_USER_STORAGE_MB: positiveInt(DEFAULT_MAX_USER_STORAGE_MB),
});

const DEFAULT_LLM_MODEL = "@cf/openai/gpt-oss-120b";

// The operator's key for the free-tier provider (ADR 0011). Both values or neither: without them
// the app runs, and asking questions says that no provider is set up.
const llmEnvSchema = z
  .object({
    CLOUDFLARE_ACCOUNT_ID: requiredString.optional(),
    CLOUDFLARE_API_TOKEN: requiredString.optional(),
    LLM_MODEL: requiredString.default(DEFAULT_LLM_MODEL),
  })
  .superRefine((env, context) => {
    if (Boolean(env.CLOUDFLARE_ACCOUNT_ID) === Boolean(env.CLOUDFLARE_API_TOKEN)) return;
    const missing = env.CLOUDFLARE_ACCOUNT_ID ? "CLOUDFLARE_API_TOKEN" : "CLOUDFLARE_ACCOUNT_ID";
    context.addIssue({ code: "custom", path: [missing], message: "Set both or neither" });
  });

// The operator's second key for the free tier (ADR 0011): where a request goes when Cloudflare is
// at its limit or down. Optional, without it there is no fallback.
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";
const groqEnvSchema = z.object({
  GROQ_API_KEY: requiredString.optional(),
  GROQ_MODEL: requiredString.default(DEFAULT_GROQ_MODEL),
});

// Encrypts the API keys of users (docs/features.md, F9): 32 random bytes, base64 encoded. Without
// it the app runs, but keys cannot be saved. Changing it makes stored keys unreadable.
const ENCRYPTION_SECRET_BYTES = 32;
const keysEnvSchema = z.object({
  KEY_ENCRYPTION_SECRET: requiredString
    .refine((value) => Buffer.from(value, "base64").length === ENCRYPTION_SECRET_BYTES)
    .optional(),
});

// "fake" makes the LLM answer deterministically without any provider. For the E2E tests only, so
// it is refused on a production deployment.
const llmSelectionEnvSchema = z
  .object({
    LLM_PROVIDER: z.enum(["cloudflare", "fake"]).default("cloudflare"),
    LLM_FAKE_DELAY_MS: z.coerce.number().int().min(0).default(0),
    VERCEL_ENV: z.string().optional(),
  })
  .superRefine((env, context) => {
    if (env.LLM_PROVIDER === "fake" && env.VERCEL_ENV === "production") {
      context.addIssue({
        code: "custom",
        path: ["LLM_PROVIDER"],
        message: "No fake in production",
      });
    }
  });

// Only NEXT_PUBLIC_* variables belong here. None are needed so far.
const clientEnvSchema = z.object({});

export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type ClientEnv = z.infer<typeof clientEnvSchema>;
export type RegistrationEnv = z.infer<typeof registrationEnvSchema>;
export type RateLimitEnv = z.infer<typeof rateLimitEnvSchema>;
export type DevOriginsEnv = z.infer<typeof devOriginsEnvSchema>;
export type UploadLimitsEnv = z.infer<typeof uploadLimitsEnvSchema>;
export type LlmEnv = z.infer<typeof llmEnvSchema>;
export type KeysEnv = z.infer<typeof keysEnvSchema>;
export type GroqEnv = z.infer<typeof groqEnvSchema>;
export type LlmSelectionEnv = z.infer<typeof llmSelectionEnvSchema>;

type RawEnv = Readonly<Record<string, string | undefined>>;

export class EnvValidationError extends Error {
  constructor(variableNames: readonly string[]) {
    // Names only: values may be secrets and must not end up in logs.
    super(
      `Missing or invalid environment variables:\n${variableNames.map((name) => `  - ${name}`).join("\n")}\nSee .env.example.`,
    );
    this.name = "EnvValidationError";
  }
}

function parse<T>(schema: z.ZodType<T>, raw: RawEnv): T {
  const result = schema.safeParse(raw);
  if (result.success) return result.data;

  const names = new Set(result.error.issues.map((issue) => issue.path.join(".")));
  throw new EnvValidationError([...names]);
}

export function parseServerEnv(raw: RawEnv): ServerEnv {
  return parse(serverEnvSchema, raw);
}

export function parseClientEnv(raw: RawEnv): ClientEnv {
  return parse(clientEnvSchema, raw);
}

export function parseRegistrationEnv(raw: RawEnv): RegistrationEnv {
  // An empty value (`MAX_ACCOUNTS=` in .env) means "use the default".
  return parse(registrationEnvSchema, { MAX_ACCOUNTS: raw.MAX_ACCOUNTS || undefined });
}

export function parseRateLimitEnv(raw: RawEnv): RateLimitEnv {
  return parse(rateLimitEnvSchema, { RATE_LIMIT_SCALE: raw.RATE_LIMIT_SCALE || undefined });
}

export function parseDevOriginsEnv(raw: RawEnv): DevOriginsEnv {
  return parse(devOriginsEnvSchema, { DEV_ALLOWED_ORIGINS: raw.DEV_ALLOWED_ORIGINS || undefined });
}

export function parseUploadLimitsEnv(raw: RawEnv): UploadLimitsEnv {
  // Empty values (`MAX_PAGES=` in .env) mean "use the default".
  return parse(uploadLimitsEnvSchema, {
    MAX_FILE_MB: raw.MAX_FILE_MB || undefined,
    MAX_PAGES: raw.MAX_PAGES || undefined,
    MAX_USER_STORAGE_MB: raw.MAX_USER_STORAGE_MB || undefined,
  });
}

export function parseLlmEnv(raw: RawEnv): LlmEnv {
  // Empty values (`CLOUDFLARE_ACCOUNT_ID=` in .env) mean "not set".
  return parse(llmEnvSchema, {
    CLOUDFLARE_ACCOUNT_ID: raw.CLOUDFLARE_ACCOUNT_ID || undefined,
    CLOUDFLARE_API_TOKEN: raw.CLOUDFLARE_API_TOKEN || undefined,
    LLM_MODEL: raw.LLM_MODEL || undefined,
  });
}

export function parseKeysEnv(raw: RawEnv): KeysEnv {
  return parse(keysEnvSchema, { KEY_ENCRYPTION_SECRET: raw.KEY_ENCRYPTION_SECRET || undefined });
}

export function parseGroqEnv(raw: RawEnv): GroqEnv {
  return parse(groqEnvSchema, {
    GROQ_API_KEY: raw.GROQ_API_KEY || undefined,
    GROQ_MODEL: raw.GROQ_MODEL || undefined,
  });
}

export function parseLlmSelectionEnv(raw: RawEnv): LlmSelectionEnv {
  return parse(llmSelectionEnvSchema, {
    LLM_PROVIDER: raw.LLM_PROVIDER || undefined,
    LLM_FAKE_DELAY_MS: raw.LLM_FAKE_DELAY_MS || undefined,
    VERCEL_ENV: raw.VERCEL_ENV || undefined,
  });
}

export function validateProcessEnv(): void {
  parseServerEnv(process.env);
  parseClientEnv(process.env);
  parseRegistrationEnv(process.env);
  parseRateLimitEnv(process.env);
  parseDevOriginsEnv(process.env);
  parseUploadLimitsEnv(process.env);
  parseLlmEnv(process.env);
  parseGroqEnv(process.env);
  parseKeysEnv(process.env);
  parseLlmSelectionEnv(process.env);
}
