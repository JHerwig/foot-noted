import { describe, expect, it } from "vitest";
import { checkPassword, PASSWORD_MAX_BYTES, PASSWORD_MIN_LENGTH } from "./password";

describe("checkPassword", () => {
  it("accepts a password of the minimum length", () => {
    expect(checkPassword("x".repeat(PASSWORD_MIN_LENGTH))).toEqual({ ok: true });
  });

  it("rejects a shorter password", () => {
    expect(checkPassword("x".repeat(PASSWORD_MIN_LENGTH - 1))).toEqual({
      ok: false,
      reason: "too-short",
    });
  });

  it("accepts exactly the maximum number of bytes", () => {
    expect(checkPassword("x".repeat(PASSWORD_MAX_BYTES))).toEqual({ ok: true });
  });

  it("rejects more bytes than bcrypt considers", () => {
    expect(checkPassword("x".repeat(PASSWORD_MAX_BYTES + 1))).toEqual({
      ok: false,
      reason: "too-long",
    });
  });

  it("counts bytes, not characters", () => {
    // 37 characters of 2 bytes each are 74 bytes.
    expect(checkPassword("ä".repeat(37))).toEqual({ ok: false, reason: "too-long" });
  });

  it("does not trim: spaces are part of a password", () => {
    expect(checkPassword("        ")).toEqual({ ok: true });
  });
});
