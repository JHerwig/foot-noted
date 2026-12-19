import { describe, expect, it } from "vitest";
import { decideRateLimit } from "./rate-limit";

const NOW = new Date("2026-12-17T10:00:00Z");
const policy = { limit: 3, windowMs: 60_000 };
const secondsAgo = (seconds: number) => new Date(NOW.getTime() - seconds * 1000);

describe("decideRateLimit", () => {
  it("allows hits up to the limit", () => {
    const hits = [secondsAgo(20), secondsAgo(10), NOW];

    expect(decideRateLimit(hits, policy, NOW)).toEqual({ allowed: true });
  });

  it("rejects the hit above the limit and says when the oldest one leaves the window", () => {
    const hits = [secondsAgo(40), secondsAgo(20), secondsAgo(10), NOW];

    expect(decideRateLimit(hits, policy, NOW)).toEqual({ allowed: false, retryAfterSeconds: 40 });
  });

  it("ignores hits outside the window", () => {
    const hits = [secondsAgo(600), secondsAgo(300), secondsAgo(61), secondsAgo(5), NOW];

    expect(decideRateLimit(hits, policy, NOW)).toEqual({ allowed: true });
  });

  it("waits until the hit that frees a slot for the next attempt expires, not until the oldest one", () => {
    // 5 hits in the window, limit 3: the 3rd newest must leave before a new hit is allowed.
    const hits = [secondsAgo(50), secondsAgo(40), secondsAgo(30), secondsAgo(20), NOW];

    expect(decideRateLimit(hits, policy, NOW)).toEqual({ allowed: false, retryAfterSeconds: 30 });
  });

  it("never asks to wait less than one second", () => {
    const almostExpired = new Date(NOW.getTime() - 59_900);
    const hits = [almostExpired, almostExpired, almostExpired, NOW];

    expect(decideRateLimit(hits, policy, NOW)).toEqual({ allowed: false, retryAfterSeconds: 1 });
  });
});
