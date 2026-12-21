import { describe, expect, it } from "vitest";
import type { AccessPreferences } from "../domain/preferences";
import { setAccessOrder } from "./set-access-order";
import type { SetActiveDeps } from "./set-access-active";

function setUp(initial: AccessPreferences | null = null) {
  let saved: AccessPreferences | null = initial;
  const deps: SetActiveDeps = {
    preferences: {
      read: async () => saved,
      save: async (_userId, preferences) => {
        saved = preferences;
      },
    },
    inheritedOrder: { read: async () => null },
  };
  return { deps, saved: () => saved };
}

const NEW_ORDER = ["groq", "cloudflare", "own", "operator"];

describe("setAccessOrder", () => {
  it("saves the new order", async () => {
    const { deps, saved } = setUp();

    expect(await setAccessOrder("u1", NEW_ORDER, deps)).toBe("saved");

    expect(saved()).toEqual({ order: NEW_ORDER, inactive: [] });
  });

  it("keeps the accesses the user switched off", async () => {
    const { deps, saved } = setUp({
      order: ["own", "operator", "cloudflare", "groq"],
      inactive: ["operator"],
    });

    await setAccessOrder("u1", NEW_ORDER, deps);

    expect(saved()?.inactive).toEqual(["operator"]);
  });

  it.each([
    ["a missing access", ["own", "groq"]],
    ["a duplicate", ["own", "own", "groq", "cloudflare"]],
    ["an unknown access", ["own", "operator", "cloudflare", "openai"]],
    ["no list", "groq"],
  ])("refuses %s", async (_name, order) => {
    const { deps, saved } = setUp();

    expect(await setAccessOrder("u1", order, deps)).toBe("invalid");
    expect(saved()).toBeNull();
  });

  it("reports a failure to save", async () => {
    const { deps } = setUp();
    deps.preferences.save = async () => {
      throw new Error("down");
    };

    expect(await setAccessOrder("u1", NEW_ORDER, deps)).toBe("unavailable");
  });
});
