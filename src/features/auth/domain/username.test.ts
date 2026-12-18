import { describe, expect, it } from "vitest";
import { loginIdentity, parseUsername } from "./username";

describe("parseUsername", () => {
  it.each([
    ["alice", "alice"],
    ["  Alice  ", "alice"],
    ["a.b_c-d9", "a.b_c-d9"],
    ["x".repeat(32), "x".repeat(32)],
  ])("accepts %j as %j", (raw, normalized) => {
    expect(parseUsername(raw)).toEqual({ ok: true, username: normalized });
  });

  it.each([
    ["", "too-short"],
    ["ab", "too-short"],
    ["x".repeat(33), "too-long"],
    ["al ice", "invalid-characters"],
    ["alice@home", "invalid-characters"],
    ["ålice", "invalid-characters"],
    ["../etc", "invalid-characters"],
  ])("rejects %j as %s", (raw, reason) => {
    expect(parseUsername(raw)).toEqual({ ok: false, reason });
  });

  it("counts length after normalization", () => {
    expect(parseUsername("  ab  ")).toEqual({ ok: false, reason: "too-short" });
  });
});

describe("loginIdentity", () => {
  it("derives the synthetic address that never receives mail", () => {
    expect(loginIdentity("alice")).toBe("alice@users.invalid");
  });
});
