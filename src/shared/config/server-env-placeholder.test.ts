import { afterEach, describe, expect, it, vi } from "vitest";
import { getPlaceholderCredentials } from "./server-env";

describe("getPlaceholderCredentials", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("returns the configured placeholder user", () => {
    vi.stubEnv("PLACEHOLDER_USER_EMAIL", "placeholder@example.test");
    vi.stubEnv("PLACEHOLDER_USER_PASSWORD", "a-long-enough-password");

    expect(getPlaceholderCredentials()).toEqual({
      email: "placeholder@example.test",
      password: "a-long-enough-password",
    });
  });
});
