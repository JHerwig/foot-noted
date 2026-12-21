import { describe, expect, it } from "vitest";
import { z } from "zod";
import { providerFor, type LlmFactories } from "./llm-access";
import type { LlmProvider, LlmResult } from "./llm-provider";

const request = { system: "s", prompt: "p", schema: z.object({}), maxOutputTokens: 1 };
const OK: LlmResult<unknown> = {
  status: "ok",
  value: {},
  usage: { inputTokens: 0, outputTokens: 0 },
};

function named(label: string, result: LlmResult<unknown>, log: string[]): LlmProvider {
  return {
    async generate<T>() {
      log.push(label);
      return result as LlmResult<T>;
    },
  };
}

function setUp(personal: LlmResult<unknown>, operator: LlmResult<unknown> = OK) {
  const log: string[] = [];
  const keys: string[] = [];
  const factories: LlmFactories = {
    personal: (key) => {
      keys.push(key);
      return named("personal", personal, log);
    },
    operator: () => named("operator", operator, log),
  };
  return { factories, log, keys };
}

describe("providerFor", () => {
  it("gives nothing to a user with neither a key nor an approval", () => {
    const { factories } = setUp(OK);

    expect(providerFor({ personalKey: null, operatorAllowed: false }, factories)).toBeNull();
  });

  it("uses the personal key alone with the key of the user", async () => {
    const { factories, log, keys } = setUp(OK);

    const provider = providerFor({ personalKey: "sk-ant-x", operatorAllowed: false }, factories);
    await provider?.generate(request);

    expect(keys).toEqual(["sk-ant-x"]);
    expect(log).toEqual(["personal"]);
  });

  it("uses the key of the operator for an approved user without a key", async () => {
    const { factories, log } = setUp(OK);

    await providerFor({ personalKey: null, operatorAllowed: true }, factories)?.generate(request);

    expect(log).toEqual(["operator"]);
  });

  it("tries the personal key first and stays with it when it works", async () => {
    const { factories, log } = setUp(OK);

    await providerFor({ personalKey: "k", operatorAllowed: true }, factories)?.generate(request);

    expect(log).toEqual(["personal"]);
  });

  it("moves on to the operator when the personal key is refused", async () => {
    const { factories, log } = setUp({ status: "invalid-key" });

    const result = await providerFor(
      { personalKey: "k", operatorAllowed: true },
      factories,
    )?.generate(request);

    expect(log).toEqual(["personal", "operator"]);
    expect(result).toEqual(OK);
  });

  it("does not move on when the personal key is only at its limit", async () => {
    const { factories, log } = setUp({ status: "rate-limited" });

    const result = await providerFor(
      { personalKey: "k", operatorAllowed: true },
      factories,
    )?.generate(request);

    expect(log).toEqual(["personal"]);
    expect(result).toEqual({ status: "rate-limited" });
  });

  it("reports a refused key to a user who may not use the operator's key", async () => {
    const { factories, log } = setUp({ status: "invalid-key" });

    const result = await providerFor(
      { personalKey: "k", operatorAllowed: false },
      factories,
    )?.generate(request);

    expect(log).toEqual(["personal"]);
    expect(result).toEqual({ status: "invalid-key" });
  });
});
