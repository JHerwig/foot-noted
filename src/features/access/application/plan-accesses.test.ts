import { describe, expect, it } from "vitest";
import type { Access, AccessPreferences } from "../domain/preferences";
import { planAccesses, type PlanDeps } from "./plan-accesses";

const ALL = new Set<Access>(["own", "operator", "cloudflare", "groq"]);

function deps(
  own: AccessPreferences | null = null,
  inherited: Access[] | null = null,
  overrides: Partial<PlanDeps> = {},
): PlanDeps {
  return {
    preferences: { read: async () => own },
    inheritedOrder: { read: async () => inherited },
    ...overrides,
  };
}

const input = (available: Set<Access> = ALL) => ({ userId: "u1", available });

describe("planAccesses", () => {
  it("uses all available accesses in the default order for a user who changed nothing", async () => {
    expect(await planAccesses(input(), deps())).toEqual(["own", "operator", "cloudflare", "groq"]);
  });

  it("takes the order of the admin for a user who changed nothing", async () => {
    const admin: Access[] = ["groq", "cloudflare", "own", "operator"];

    expect(await planAccesses(input(), deps(null, admin))).toEqual(admin);
  });

  it("leaves out what is not available to the user", async () => {
    const available = new Set<Access>(["cloudflare", "groq"]);

    expect(await planAccesses(input(available), deps())).toEqual(["cloudflare", "groq"]);
  });

  it("follows the own order and leaves out what the user switched off", async () => {
    const own: AccessPreferences = {
      order: ["groq", "own", "operator", "cloudflare"],
      inactive: ["operator"],
    };

    expect(
      await planAccesses(input(), deps(own, ["own", "operator", "cloudflare", "groq"])),
    ).toEqual(["groq", "own", "cloudflare"]);
  });

  it("does not bring back an access the user may no longer use, even when it is switched on", async () => {
    const own: AccessPreferences = {
      order: ["operator", "own", "cloudflare", "groq"],
      inactive: [],
    };
    const available = new Set<Access>(["own", "cloudflare", "groq"]);

    expect(await planAccesses(input(available), deps(own))).toEqual(["own", "cloudflare", "groq"]);
  });

  it("is empty when the user switched everything off", async () => {
    const own: AccessPreferences = {
      order: ["own", "operator", "cloudflare", "groq"],
      inactive: ["own", "operator", "cloudflare", "groq"],
    };

    expect(await planAccesses(input(), deps(own))).toEqual([]);
  });

  it("falls back to the default when the preferences cannot be read, availability still applies", async () => {
    const broken = deps(null, null, {
      preferences: {
        read: async () => {
          throw new Error("down");
        },
      },
    });
    const available = new Set<Access>(["cloudflare"]);

    expect(await planAccesses(input(available), broken)).toEqual(["cloudflare"]);
  });

  it("falls back to the default when the order of the admin cannot be read", async () => {
    const broken = deps(null, null, {
      inheritedOrder: {
        read: async () => {
          throw new Error("down");
        },
      },
    });

    expect(await planAccesses(input(), broken)).toEqual(["own", "operator", "cloudflare", "groq"]);
  });
});
