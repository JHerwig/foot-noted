import { describe, expect, it } from "vitest";
import type { Access, AccessPreferences } from "../domain/preferences";
import { planAccessAfterFailure, planAccesses, type PlanDeps } from "./plan-accesses";

const ALL = new Set<Access>(["own", "operator", "cloudflare", "groq"]);
const ORDER: Access[] = ["own", "operator", "cloudflare", "groq"];

const deps = (own: AccessPreferences | null): PlanDeps => ({
  preferences: { read: async () => own },
  inheritedOrder: { read: async () => null },
});
const input = (available = ALL) => ({ userId: "u1", available });

describe("planAccesses with a chosen access", () => {
  it("asks only the access the user picked", async () => {
    const own: AccessPreferences = { order: ORDER, inactive: [], preferred: "cloudflare" };

    expect(await planAccesses(input(), deps(own))).toEqual(["cloudflare"]);
  });

  it("goes back to Auto when the picked access is not available or switched off", async () => {
    const gone = new Set<Access>(["own", "groq"]);
    const own: AccessPreferences = { order: ORDER, inactive: [], preferred: "cloudflare" };
    const off: AccessPreferences = {
      order: ORDER,
      inactive: ["cloudflare"],
      preferred: "cloudflare",
    };

    expect(await planAccesses(input(gone), deps(own))).toEqual(["own", "groq"]);
    expect(await planAccesses(input(), deps(off))).toEqual(["own", "operator", "groq"]);
  });
});

describe("planAccessAfterFailure", () => {
  it("leaves out the picked access and goes through the others in order", async () => {
    const own: AccessPreferences = { order: ORDER, inactive: [], preferred: "operator" };

    expect(await planAccessAfterFailure(input(), deps(own))).toEqual(["own", "cloudflare", "groq"]);
  });

  it("leaves out the own key in Auto, whose failure the user saw", async () => {
    expect(await planAccessAfterFailure(input(), deps(null))).toEqual([
      "operator",
      "cloudflare",
      "groq",
    ]);
  });

  it("is empty when nothing else is left", async () => {
    expect(await planAccessAfterFailure(input(new Set<Access>(["own"])), deps(null))).toEqual([]);
  });
});
