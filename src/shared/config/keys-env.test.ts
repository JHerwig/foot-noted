import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { EnvValidationError, parseKeysEnv } from "./env";

describe("parseKeysEnv", () => {
  it("runs without a secret, which only means that keys cannot be saved", () => {
    expect(parseKeysEnv({})).toEqual({ KEY_ENCRYPTION_SECRET: undefined });
    expect(parseKeysEnv({ KEY_ENCRYPTION_SECRET: "" })).toEqual({
      KEY_ENCRYPTION_SECRET: undefined,
    });
  });

  it("takes 32 bytes in base64", () => {
    const secret = randomBytes(32).toString("base64");

    expect(parseKeysEnv({ KEY_ENCRYPTION_SECRET: secret })).toEqual({
      KEY_ENCRYPTION_SECRET: secret,
    });
  });

  it("refuses a secret of the wrong size, naming the variable but not its value", () => {
    const wrong = Buffer.from("zu kurz").toString("base64");

    expect(() => parseKeysEnv({ KEY_ENCRYPTION_SECRET: wrong })).toThrow(EnvValidationError);
    expect(() => parseKeysEnv({ KEY_ENCRYPTION_SECRET: wrong })).toThrow("KEY_ENCRYPTION_SECRET");
    expect(() => parseKeysEnv({ KEY_ENCRYPTION_SECRET: wrong })).not.toThrow(wrong);
  });
});
