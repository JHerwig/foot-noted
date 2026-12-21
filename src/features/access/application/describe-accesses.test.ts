import { describe, expect, it } from "vitest";
import { DEFAULT_ACCESS_SETTINGS, type AccessSettings } from "../domain/access";
import type { Access, AccessPreferences } from "../domain/preferences";
import { describeAccesses, type DescribeDeps } from "./describe-accesses";

function deps(overrides: Partial<DescribeDeps> = {}): DescribeDeps {
  return {
    settings: { read: async () => DEFAULT_ACCESS_SETTINGS },
    approvals: { isApproved: async () => false },
    operatorKey: { isAvailable: async () => true },
    preferences: { read: async () => null },
    inheritedOrder: { read: async () => null },
    ...overrides,
  };
}

const user = { id: "u1", role: "user" };
const entry = (list: Awaited<ReturnType<typeof describeAccesses>>, access: Access) =>
  list.status === "ok" ? list.entries.find((item) => item.access === access) : undefined;

describe("describeAccesses", () => {
  it("lists every access in the default order, the usable ones active", async () => {
    const result = await describeAccesses(user, { hasOwnKey: true }, deps());

    expect(result).toEqual({
      status: "ok",
      entries: [
        { access: "own", usable: true, active: true },
        { access: "operator", usable: false, reason: "not-approved", active: false },
        { access: "cloudflare", usable: true, active: true },
        { access: "groq", usable: true, active: true },
      ],
    });
  });

  it("says why the own key is not usable", async () => {
    const result = await describeAccesses(user, { hasOwnKey: false }, deps());

    expect(entry(result, "own")).toEqual({
      access: "own",
      usable: false,
      reason: "no-key",
      active: false,
    });
  });

  it("separates an access the admin has not approved from a key the admin has not stored", async () => {
    const approved = deps({ approvals: { isApproved: async () => true } });
    const noKey = deps({
      approvals: { isApproved: async () => true },
      operatorKey: { isAvailable: async () => false },
    });

    expect(entry(await describeAccesses(user, { hasOwnKey: true }, approved), "operator")).toEqual({
      access: "operator",
      usable: true,
      active: true,
    });
    expect(entry(await describeAccesses(user, { hasOwnKey: true }, noKey), "operator")).toEqual({
      access: "operator",
      usable: false,
      reason: "no-operator-key",
      active: false,
    });
  });

  it("shows an access the admin restricted as not approved", async () => {
    const restricted: AccessSettings = { ...DEFAULT_ACCESS_SETTINGS, groq: "approved" };

    const result = await describeAccesses(
      user,
      { hasOwnKey: true },
      deps({ settings: { read: async () => restricted } }),
    );

    expect(entry(result, "groq")).toMatchObject({ usable: false, reason: "not-approved" });
  });

  it("follows the saved order and shows a switched-off access as inactive but usable", async () => {
    const saved: AccessPreferences = {
      order: ["groq", "cloudflare", "own", "operator"],
      inactive: ["cloudflare"],
    };

    const result = await describeAccesses(
      user,
      { hasOwnKey: true },
      deps({ preferences: { read: async () => saved } }),
    );

    expect(result.status === "ok" && result.entries.map((item) => item.access)).toEqual([
      "groq",
      "cloudflare",
      "own",
      "operator",
    ]);
    expect(entry(result, "cloudflare")).toEqual({
      access: "cloudflare",
      usable: true,
      active: false,
    });
  });

  it("takes the order of the admin for a user who never chose", async () => {
    const order: Access[] = ["groq", "cloudflare", "own", "operator"];

    const result = await describeAccesses(
      user,
      { hasOwnKey: true },
      deps({ inheritedOrder: { read: async () => order } }),
    );

    expect(result.status === "ok" && result.entries.map((item) => item.access)).toEqual(order);
  });

  it("is unavailable when the settings cannot be read", async () => {
    const result = await describeAccesses(
      user,
      { hasOwnKey: true },
      deps({
        settings: {
          read: async () => {
            throw new Error("down");
          },
        },
      }),
    );

    expect(result).toEqual({ status: "unavailable" });
  });

  it("falls back to the default order when the saved choices cannot be read", async () => {
    const down = async () => {
      throw new Error("down");
    };

    const result = await describeAccesses(
      user,
      { hasOwnKey: true },
      deps({ preferences: { read: down }, inheritedOrder: { read: down } }),
    );

    expect(result.status === "ok" && result.entries.map((item) => item.access)).toEqual([
      "own",
      "operator",
      "cloudflare",
      "groq",
    ]);
  });
});
