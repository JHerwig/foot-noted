import { decideRateLimit, RATE_LIMITS, type RateLimitPolicy } from "../domain/rate-limit";
import { parseUsername } from "../domain/username";

// Implemented by the infrastructure layer, faked in tests. Records one hit for `key` at `now` and
// returns every hit of that key inside the window, including the new one. Must be shared across
// instances and survive restarts.
export type RateLimitStore = {
  recordHit(key: string, now: Date, windowMs: number): Promise<Date[]>;
};

// `limitScale` multiplies every limit. 1 in production, raised only by the test setups.
export type RateLimitDeps = { store: RateLimitStore; now: () => Date; limitScale: number };

export type AttemptCheck =
  | { status: "allowed" }
  | { status: "limited"; retryAfterSeconds: number }
  | { status: "unavailable" };

type Limit = { key: string; policy: RateLimitPolicy };

// Every limit is evaluated, so that each of them counts the attempt. The longest wait wins.
async function checkLimits(limits: Limit[], deps: RateLimitDeps): Promise<AttemptCheck> {
  const now = deps.now();
  try {
    const decisions = await Promise.all(
      limits.map(async ({ key, policy }) =>
        decideRateLimit(
          await deps.store.recordHit(key, now, policy.windowMs),
          { ...policy, limit: policy.limit * deps.limitScale },
          now,
        ),
      ),
    );
    const waits = decisions.flatMap((decision) => (decision.allowed ? [] : [decision]));
    if (waits.length === 0) return { status: "allowed" };
    return {
      status: "limited",
      retryAfterSeconds: Math.max(...waits.map((wait) => wait.retryAfterSeconds)),
    };
  } catch {
    // Without a counter the protection is gone, so the attempt is not let through.
    return { status: "unavailable" };
  }
}

export function checkLoginAttempt(
  attempt: { ip: string; username: string },
  deps: RateLimitDeps,
): Promise<AttemptCheck> {
  const limits: Limit[] = [{ key: `login:ip:${attempt.ip}`, policy: RATE_LIMITS.loginPerIp }];
  // A name that cannot exist cannot be guessed either, and must not fill the table with junk keys.
  const username = parseUsername(attempt.username);
  if (username.ok) {
    limits.push({
      key: `login:username:${username.username}`,
      policy: RATE_LIMITS.loginPerUsername,
    });
  }
  return checkLimits(limits, deps);
}

export function checkRegistrationAttempt(
  attempt: { ip: string },
  deps: RateLimitDeps,
): Promise<AttemptCheck> {
  return checkLimits(
    [{ key: `register:ip:${attempt.ip}`, policy: RATE_LIMITS.registrationPerIp }],
    deps,
  );
}
