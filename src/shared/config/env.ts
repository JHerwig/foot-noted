import { z } from "zod";

const requiredString = z.string().trim().min(1);

const serverEnvSchema = z.object({
  SUPABASE_URL: z.url({ protocol: /^https?$/ }),
  SUPABASE_PUBLISHABLE_KEY: requiredString,
  SUPABASE_SECRET_KEY: requiredString,
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

// Only NEXT_PUBLIC_* variables belong here. None are needed so far.
const clientEnvSchema = z.object({});

export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type ClientEnv = z.infer<typeof clientEnvSchema>;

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

export function validateProcessEnv(): void {
  parseServerEnv(process.env);
  parseClientEnv(process.env);
}
