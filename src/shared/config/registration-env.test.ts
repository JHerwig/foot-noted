import { afterEach, describe, expect, it, vi } from "vitest";
import { parseRegistrationEnv } from "./env";
import { getMaxAccounts } from "./server-env";

describe("parseRegistrationEnv", () => {
  it("defaults to 10 accounts", () => {
    expect(parseRegistrationEnv({})).toEqual({ MAX_ACCOUNTS: 10 });
  });

  it("treats an empty value as unset", () => {
    expect(parseRegistrationEnv({ MAX_ACCOUNTS: "" })).toEqual({ MAX_ACCOUNTS: 10 });
  });

  it("reads a configured limit", () => {
    expect(parseRegistrationEnv({ MAX_ACCOUNTS: "25" })).toEqual({ MAX_ACCOUNTS: 25 });
  });

  it.each(["0", "-1", "abc", "2.5"])("rejects %j and names the variable", (value) => {
    expect(() => parseRegistrationEnv({ MAX_ACCOUNTS: value })).toThrow("MAX_ACCOUNTS");
  });
});

describe("getMaxAccounts", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("reads the limit from the process environment", () => {
    vi.stubEnv("MAX_ACCOUNTS", "7");

    expect(getMaxAccounts()).toBe(7);
  });
});
