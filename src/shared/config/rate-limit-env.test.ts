import { describe, expect, it } from "vitest";
import { EnvValidationError, parseRateLimitEnv } from "./env";

describe("parseRateLimitEnv", () => {
  it("defaults to the real limits", () => {
    expect(parseRateLimitEnv({})).toEqual({ RATE_LIMIT_SCALE: 1 });
  });

  it("treats an empty value as unset", () => {
    expect(parseRateLimitEnv({ RATE_LIMIT_SCALE: "" })).toEqual({ RATE_LIMIT_SCALE: 1 });
  });

  it("accepts a whole number of at least 1", () => {
    expect(parseRateLimitEnv({ RATE_LIMIT_SCALE: "1000" })).toEqual({ RATE_LIMIT_SCALE: 1000 });
  });

  it.each(["0", "-3", "1.5", "many"])("rejects %s", (value) => {
    expect(() => parseRateLimitEnv({ RATE_LIMIT_SCALE: value })).toThrow(EnvValidationError);
  });
});
