import { describe, expect, it } from "vitest";
import { EnvValidationError, parseDevOriginsEnv } from "./env";

describe("parseDevOriginsEnv", () => {
  it("allows no extra origin by default", () => {
    expect(parseDevOriginsEnv({})).toEqual({ DEV_ALLOWED_ORIGINS: [] });
  });

  it("treats an empty value as unset", () => {
    expect(parseDevOriginsEnv({ DEV_ALLOWED_ORIGINS: "" })).toEqual({ DEV_ALLOWED_ORIGINS: [] });
  });

  it("accepts a single host", () => {
    expect(parseDevOriginsEnv({ DEV_ALLOWED_ORIGINS: "192.168.178.100" })).toEqual({
      DEV_ALLOWED_ORIGINS: ["192.168.178.100"],
    });
  });

  it("accepts several hosts and ignores spaces and empty entries", () => {
    expect(
      parseDevOriginsEnv({ DEV_ALLOWED_ORIGINS: " 192.168.178.100 ,, 10.0.2.2 ,dev.local," }),
    ).toEqual({ DEV_ALLOWED_ORIGINS: ["192.168.178.100", "10.0.2.2", "dev.local"] });
  });

  it.each(["http://192.168.178.100", "192.168.178.100:3001", "a/b", "bad host"])(
    "rejects %s",
    (value) => {
      expect(() => parseDevOriginsEnv({ DEV_ALLOWED_ORIGINS: value })).toThrow(EnvValidationError);
    },
  );
});
