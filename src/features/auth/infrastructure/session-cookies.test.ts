import { describe, expect, it } from "vitest";
import { isSecureRequest, sessionCookieOptions } from "./session-cookies";

describe("sessionCookieOptions", () => {
  it("is HttpOnly and SameSite=Lax and marks cookies Secure over HTTPS", () => {
    expect(sessionCookieOptions({ secure: true })).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
    });
  });

  it("omits Secure over plain HTTP so that local development works", () => {
    expect(sessionCookieOptions({ secure: false }).secure).toBe(false);
  });
});

describe("isSecureRequest", () => {
  it.each([
    ["https", null, true],
    ["http", null, false],
    [null, null, false],
    // Behind a proxy the original scheme arrives in x-forwarded-proto.
    ["http", "https", true],
    ["https", "http", false],
    [null, "https", true],
  ])("for scheme %s and forwarded %s gives %s", (scheme, forwarded, expected) => {
    expect(isSecureRequest({ scheme, forwardedProto: forwarded })).toBe(expected);
  });
});
