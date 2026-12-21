import { describe, expect, it } from "vitest";
import { DEFAULT_ACCESS_SETTINGS, SHARED_ACCESSES, mayUseShared } from "./access";

describe("mayUseShared", () => {
  it("lets everybody use an access that is open to all", () => {
    expect(mayUseShared("all", { isAdmin: false, approved: false })).toBe(true);
  });

  it("keeps an access that needs an approval from users without one", () => {
    expect(mayUseShared("approved", { isAdmin: false, approved: false })).toBe(false);
  });

  it("gives an approved user the accesses that need an approval", () => {
    expect(mayUseShared("approved", { isAdmin: false, approved: true })).toBe(true);
  });

  it("lets the admin use everything, approved or not", () => {
    expect(mayUseShared("approved", { isAdmin: true, approved: false })).toBe(true);
    expect(mayUseShared("all", { isAdmin: true, approved: false })).toBe(true);
  });
});

describe("DEFAULT_ACCESS_SETTINGS", () => {
  it("opens Cloudflare and Groq to all and keeps the key of the operator for approved users", () => {
    expect(DEFAULT_ACCESS_SETTINGS).toEqual({
      operator: "approved",
      cloudflare: "all",
      groq: "all",
    });
  });

  it("has a setting for every shared access", () => {
    expect(Object.keys(DEFAULT_ACCESS_SETTINGS).sort()).toEqual([...SHARED_ACCESSES].sort());
  });
});
