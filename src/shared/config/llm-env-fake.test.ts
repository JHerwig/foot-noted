import { describe, expect, it } from "vitest";
import { parseLlmSelectionEnv } from "./env";

describe("parseLlmSelectionEnv with the fake provider", () => {
  it("allows the fake provider with a delay outside of production", () => {
    expect(parseLlmSelectionEnv({ LLM_PROVIDER: "fake", LLM_FAKE_DELAY_MS: "250" })).toMatchObject({
      LLM_PROVIDER: "fake",
      LLM_FAKE_DELAY_MS: 250,
    });
    expect(parseLlmSelectionEnv({ LLM_PROVIDER: "fake", VERCEL_ENV: "preview" }).LLM_PROVIDER).toBe(
      "fake",
    );
  });

  it("uses Cloudflare and no delay by default", () => {
    expect(parseLlmSelectionEnv({})).toEqual({ LLM_PROVIDER: "cloudflare", LLM_FAKE_DELAY_MS: 0 });
  });

  it("refuses the fake provider in production", () => {
    expect(() => parseLlmSelectionEnv({ LLM_PROVIDER: "fake", VERCEL_ENV: "production" })).toThrow(
      /LLM_PROVIDER/,
    );
  });

  it("refuses an unknown provider", () => {
    expect(() => parseLlmSelectionEnv({ LLM_PROVIDER: "openai" })).toThrow(/LLM_PROVIDER/);
  });
});
