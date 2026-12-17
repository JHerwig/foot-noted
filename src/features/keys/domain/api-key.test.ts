import { describe, expect, it } from "vitest";
import { checkApiKey, hintOf } from "./api-key";

const GOOD = `sk-ant-${"a1B2".repeat(8)}`;

describe("checkApiKey", () => {
  it("accepts a key of the right shape and trims it", () => {
    expect(checkApiKey("claude", `  ${GOOD}\n`)).toEqual({ ok: true, key: GOOD });
  });

  it("refuses a key of another provider", () => {
    expect(checkApiKey("claude", `sk-proj-${"a".repeat(30)}`)).toEqual({
      ok: false,
      reason: "invalid",
    });
  });

  it("refuses a key that is too short, too long or has odd characters", () => {
    expect(checkApiKey("claude", "sk-ant-abc").ok).toBe(false);
    expect(checkApiKey("claude", `sk-ant-${"a".repeat(400)}`).ok).toBe(false);
    expect(checkApiKey("claude", `sk-ant-${"a".repeat(20)} und mehr`).ok).toBe(false);
    expect(checkApiKey("claude", "").ok).toBe(false);
  });
});

describe("hintOf", () => {
  it("is the end of the key", () => {
    expect(hintOf(GOOD)).toBe("a1B2");
  });
});
