import { describe, expect, it } from "vitest";
import { z } from "zod";
import { providersInOrder } from "./llm-chain";
import type { LlmProvider, LlmResult } from "./llm-provider";
import { withTokenPool, type PoolStatus, type TokenPool } from "./token-pool";

const request = { system: "s", prompt: "p", schema: z.object({}), maxOutputTokens: 1 };
const OK: LlmResult<unknown> = {
  status: "ok",
  value: {},
  usage: { inputTokens: 1, outputTokens: 1 },
};

const EMPTY: PoolStatus = {
  tokenLimit: 10,
  windowSeconds: 3600,
  windowStartedAt: new Date(),
  usedTokens: 10,
};

function poolWith(status: PoolStatus): TokenPool {
  return {
    status: () => Promise.resolve(status),
    add: () => Promise.resolve(status),
    configure: () => Promise.resolve(),
  };
}

function provider(result: LlmResult<unknown>, log: string[], name: string): LlmProvider {
  return {
    async generate<T>() {
      log.push(name);
      return result as LlmResult<T>;
    },
  };
}

describe("an empty shared pool in the order of accesses", () => {
  it("moves on to the next access without asking the operator key", async () => {
    const log: string[] = [];
    const chain = providersInOrder([
      { name: "operator", provider: withTokenPool(provider(OK, log, "operator"), poolWith(EMPTY)) },
      { name: "cloudflare", provider: provider(OK, log, "cloudflare") },
    ]);

    expect(await chain?.generate(request)).toEqual(OK);
    expect(log).toEqual(["cloudflare"]);
  });

  it("reports the empty pool when no access is left", async () => {
    const log: string[] = [];
    const chain = providersInOrder([
      { name: "operator", provider: withTokenPool(provider(OK, log, "operator"), poolWith(EMPTY)) },
    ]);

    expect(await chain?.generate(request)).toEqual({ status: "pool-empty" });
    expect(log).toEqual([]);
  });
});
