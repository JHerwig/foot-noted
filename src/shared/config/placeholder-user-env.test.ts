import { afterEach, describe, expect, it, vi } from "vitest";
import { parsePlaceholderUserEnv, validateProcessEnv } from "./env";

const valid = {
  PLACEHOLDER_USER_EMAIL: "placeholder@example.test",
  PLACEHOLDER_USER_PASSWORD: "a-long-enough-password",
};

describe("parsePlaceholderUserEnv", () => {
  it("returns the credentials when valid", () => {
    expect(parsePlaceholderUserEnv(valid)).toEqual(valid);
  });

  it.each([
    ["PLACEHOLDER_USER_EMAIL", undefined],
    ["PLACEHOLDER_USER_EMAIL", "not-an-email"],
    ["PLACEHOLDER_USER_PASSWORD", undefined],
    ["PLACEHOLDER_USER_PASSWORD", "short"],
  ])("names %s when it is %s", (name, value) => {
    expect(() => parsePlaceholderUserEnv({ ...valid, [name]: value })).toThrow(name);
  });

  it("does not leak the password into the message", () => {
    expect(() => parsePlaceholderUserEnv({ ...valid, PLACEHOLDER_USER_PASSWORD: "tiny" })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining("tiny") }),
    );
  });
});

describe("validateProcessEnv with the placeholder user", () => {
  afterEach(() => vi.unstubAllEnvs());

  const serverVars = {
    SUPABASE_URL: "http://127.0.0.1:54321",
    SUPABASE_PUBLISHABLE_KEY: "k",
    SUPABASE_SECRET_KEY: "s",
    DATABASE_URL: "postgresql://u:p@127.0.0.1:54322/postgres",
  };

  it("passes when everything is set", () => {
    for (const [name, value] of Object.entries({ ...serverVars, ...valid })) {
      vi.stubEnv(name, value);
    }

    expect(() => validateProcessEnv()).not.toThrow();
  });

  it("fails when the placeholder user is missing", () => {
    for (const [name, value] of Object.entries({ ...serverVars, ...valid })) {
      vi.stubEnv(name, value);
    }
    vi.stubEnv("PLACEHOLDER_USER_EMAIL", "");

    expect(() => validateProcessEnv()).toThrow("PLACEHOLDER_USER_EMAIL");
  });
});
