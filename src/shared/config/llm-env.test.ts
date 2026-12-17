import { describe, expect, it } from "vitest";
import { EnvValidationError, parseLlmEnv } from "./env";

describe("parseLlmEnv", () => {
  it("runs without a provider and uses the default model", () => {
    expect(parseLlmEnv({})).toEqual({ LLM_MODEL: "@cf/openai/gpt-oss-120b" });
    expect(
      parseLlmEnv({ CLOUDFLARE_ACCOUNT_ID: "", CLOUDFLARE_API_TOKEN: "", LLM_MODEL: "" }),
    ).toEqual({ LLM_MODEL: "@cf/openai/gpt-oss-120b" });
  });

  it("takes account, token and model when they are set", () => {
    expect(
      parseLlmEnv({
        CLOUDFLARE_ACCOUNT_ID: "acc",
        CLOUDFLARE_API_TOKEN: "tok",
        LLM_MODEL: "@cf/other/model",
      }),
    ).toEqual({
      CLOUDFLARE_ACCOUNT_ID: "acc",
      CLOUDFLARE_API_TOKEN: "tok",
      LLM_MODEL: "@cf/other/model",
    });
  });

  it("names the variable that is missing when only one of the two is set", () => {
    expect(() => parseLlmEnv({ CLOUDFLARE_ACCOUNT_ID: "acc" })).toThrow(EnvValidationError);
    expect(() => parseLlmEnv({ CLOUDFLARE_ACCOUNT_ID: "acc" })).toThrow(/CLOUDFLARE_API_TOKEN/);
    expect(() => parseLlmEnv({ CLOUDFLARE_API_TOKEN: "tok" })).toThrow(/CLOUDFLARE_ACCOUNT_ID/);
  });

  it("does not put a secret into the error", () => {
    expect(() => parseLlmEnv({ CLOUDFLARE_API_TOKEN: "super-secret" })).not.toThrow(/super-secret/);
  });
});
