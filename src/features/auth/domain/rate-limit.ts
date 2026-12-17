export type RateLimitPolicy = { limit: number; windowMs: number };

const MINUTE_MS = 60_000;

export const RATE_LIMITS = {
  loginPerIp: { limit: 10, windowMs: 15 * MINUTE_MS },
  loginPerUsername: { limit: 5, windowMs: 15 * MINUTE_MS },
  registrationPerIp: { limit: 5, windowMs: 60 * MINUTE_MS },
} as const satisfies Record<string, RateLimitPolicy>;

export type RateLimitDecision = { allowed: true } | { allowed: false; retryAfterSeconds: number };

// `hits` includes the attempt being decided. It is allowed while at most `limit` hits fall into
// the window; otherwise the caller must wait until enough old hits have left it.
export function decideRateLimit(
  hits: readonly Date[],
  policy: RateLimitPolicy,
  now: Date,
): RateLimitDecision {
  const windowStart = now.getTime() - policy.windowMs;
  const inWindow = hits
    .map((hit) => hit.getTime())
    .filter((time) => time > windowStart)
    .sort((a, b) => b - a);

  if (inWindow.length <= policy.limit) return { allowed: true };

  // The next attempt counts as a hit itself, so only `limit - 1` of the current ones may remain.
  // Newest-first, the hit at that index is the one whose expiry makes room again.
  const blocking = inWindow[policy.limit - 1] as number;
  const retryAfterMs = blocking + policy.windowMs - now.getTime();
  return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)) };
}
