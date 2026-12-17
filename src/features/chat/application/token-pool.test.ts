import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { LlmProvider, LlmResult } from "./llm-provider";
import {
  isEmpty,
  parsePoolSettings,
  resetsAt,
  withTokenPool,
  type PoolStatus,
  type TokenPool,
} from "./token-pool";

const request = { system: "s", prompt: "p", schema: z.object({}), maxOutputTokens: 1 };
const STARTED = new Date("2026-12-17T08:00:00Z");

const status = (usedTokens: number, tokenLimit = 1000): PoolStatus => ({
  tokenLimit,
  windowSeconds: 3600,
  windowStartedAt: STARTED,
  usedTokens,
});

function setUp(initial: PoolStatus | "broken", result: LlmResult<unknown>) {
  const added: number[] = [];
  const calls: number[] = [];
  const pool: TokenPool = {
    async status() {
      if (initial === "broken") throw new Error("down");
      return initial;
    },
    async add(tokens) {
      if (initial === "broken") throw new Error("down");
      added.push(tokens);
      return initial;
    },
    async configure() {},
  };
  const provider: LlmProvider = {
    async generate<T>() {
      calls.push(1);
      return result as LlmResult<T>;
    },
  };
  return { guarded: withTokenPool(provider, pool), added, calls };
}

const OK: LlmResult<unknown> = {
  status: "ok",
  value: {},
  usage: { inputTokens: 40, outputTokens: 2 },
};

describe("withTokenPool", () => {
  it("asks the provider and counts what the answer cost", async () => {
    const { guarded, added } = setUp(status(10), OK);

    expect(await guarded.generate(request)).toEqual(OK);
    expect(added).toEqual([42]);
  });

  it("does not call the provider when the pool is empty", async () => {
    const { guarded, calls, added } = setUp(status(1000), OK);

    expect(await guarded.generate(request)).toEqual({ status: "pool-empty" });
    expect(calls).toEqual([]);
    expect(added).toEqual([]);
  });

  it("counts nothing for a call that failed", async () => {
    const { guarded, added } = setUp(status(10), { status: "rate-limited" });

    expect(await guarded.generate(request)).toEqual({ status: "rate-limited" });
    expect(added).toEqual([]);
  });

  it("lets the question through when the pool cannot be read", async () => {
    const { guarded, calls } = setUp("broken", OK);

    expect(await guarded.generate(request)).toEqual(OK);
    expect(calls).toEqual([1]);
  });
});

describe("pool status", () => {
  it("is empty once the limit is used up", () => {
    expect(isEmpty(status(999))).toBe(false);
    expect(isEmpty(status(1000))).toBe(true);
    expect(isEmpty(status(1500))).toBe(true);
  });

  it("is free again when the window is over", () => {
    expect(resetsAt(status(0)).toISOString()).toBe("2026-12-17T09:00:00.000Z");
  });
});

describe("parsePoolSettings", () => {
  it("turns hours into seconds", () => {
    expect(parsePoolSettings({ tokenLimit: "50000", windowHours: "24" })).toEqual({
      ok: true,
      settings: { tokenLimit: 50000, windowSeconds: 86400 },
    });
  });

  it("names the field that is wrong", () => {
    const result = parsePoolSettings({ tokenLimit: "0", windowHours: "24" });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors.tokenLimit).toMatch(/ganze Zahl/);
    expect(result.fieldErrors.windowHours).toBeUndefined();
  });

  it("names only the window when the limit is fine", () => {
    const result = parsePoolSettings({ tokenLimit: "100", windowHours: "0" });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors.tokenLimit).toBeUndefined();
    expect(result.fieldErrors.windowHours).toBeDefined();
  });

  it("refuses text, decimals and a window that is too long", () => {
    const result = parsePoolSettings({ tokenLimit: "viel", windowHours: "1000" });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors.tokenLimit).toBeDefined();
    expect(result.fieldErrors.windowHours).toMatch(/720/);
    expect(parsePoolSettings({ tokenLimit: "1.5", windowHours: "2" }).ok).toBe(false);
  });
});
