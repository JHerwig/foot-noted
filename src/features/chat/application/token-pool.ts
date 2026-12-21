import { z } from "zod";
import type { LlmProvider } from "./llm-provider";

export type PoolStatus = {
  tokenLimit: number;
  windowSeconds: number;
  windowStartedAt: Date;
  usedTokens: number;
};

// Implemented by the infrastructure layer with the secret key. Throw on failure.
export type TokenPool = {
  // Starts a new window if the old one is over.
  status(): Promise<PoolStatus>;
  add(tokens: number): Promise<PoolStatus>;
  configure(settings: PoolSettings): Promise<void>;
};

export function isEmpty(status: PoolStatus): boolean {
  return status.usedTokens >= status.tokenLimit;
}

export function resetsAt(status: PoolStatus): Date {
  return new Date(status.windowStartedAt.getTime() + status.windowSeconds * 1000);
}

// The shared pool is for the key of the operator only. A question that finds it empty is not sent
// to the provider; what an answered one costs is counted afterwards. If the pool itself cannot be
// read, the question goes through: a broken counter must not take the app down.
export function withTokenPool(provider: LlmProvider, pool: TokenPool): LlmProvider {
  return {
    async generate(request) {
      const before = await pool.status().catch(() => null);
      if (before && isEmpty(before)) return { status: "pool-empty" };

      const result = await provider.generate(request);
      if (result.status === "ok") {
        await pool.add(result.usage.inputTokens + result.usage.outputTokens).catch(() => undefined);
      }
      return result;
    },
  };
}

const SECONDS_PER_HOUR = 3600;
const MAX_TOKEN_LIMIT = 1_000_000_000;
const MAX_WINDOW_HOURS = 720;

const settingsSchema = z.object({
  tokenLimit: z.coerce.number().int().min(1).max(MAX_TOKEN_LIMIT),
  windowHours: z.coerce.number().int().min(1).max(MAX_WINDOW_HOURS),
});

export type PoolSettings = { tokenLimit: number; windowSeconds: number };

export type PoolSettingsResult =
  | { ok: true; settings: PoolSettings }
  | { ok: false; fieldErrors: { tokenLimit?: string; windowHours?: string } };

export function parsePoolSettings(input: {
  tokenLimit: unknown;
  windowHours: unknown;
}): PoolSettingsResult {
  const parsed = settingsSchema.safeParse(input);
  if (parsed.success) {
    return {
      ok: true,
      settings: {
        tokenLimit: parsed.data.tokenLimit,
        windowSeconds: parsed.data.windowHours * SECONDS_PER_HOUR,
      },
    };
  }
  const failed = new Set(parsed.error.issues.map((issue) => String(issue.path[0])));
  return {
    ok: false,
    fieldErrors: {
      tokenLimit: failed.has("tokenLimit")
        ? `Gib eine ganze Zahl zwischen 1 und ${MAX_TOKEN_LIMIT.toLocaleString("de-DE")} ein.`
        : undefined,
      windowHours: failed.has("windowHours")
        ? `Gib ganze Stunden zwischen 1 und ${MAX_WINDOW_HOURS} ein.`
        : undefined,
    },
  };
}
