import { describe, expect, it } from "vitest";
import type { Access, AccessPreferences } from "../domain/preferences";
import { chooseAccess } from "./choose-access";
import { setAccessActive, type SetActiveDeps } from "./set-access-active";
import { setAccessOrder } from "./set-access-order";

function setUp(initial: AccessPreferences | null = null, inherited: Access[] | null = null) {
  let saved: AccessPreferences | null = initial;
  const deps: SetActiveDeps = {
    preferences: {
      read: async () => saved,
      save: async (_userId, preferences) => {
        saved = preferences;
      },
    },
    inheritedOrder: { read: async () => inherited },
  };
  return { deps, saved: () => saved };
}

describe("chooseAccess", () => {
  it("saves the access the user picked and keeps their order", async () => {
    const { deps, saved } = setUp({
      order: ["groq", "own", "operator", "cloudflare"],
      inactive: [],
    });

    expect(await chooseAccess("u1", "cloudflare", deps)).toBe("saved");

    expect(saved()).toEqual({
      order: ["groq", "own", "operator", "cloudflare"],
      inactive: [],
      preferred: "cloudflare",
    });
  });

  it("takes the order of the admin for a user who never chose", async () => {
    const { deps, saved } = setUp(null, ["groq", "cloudflare", "own", "operator"]);

    await chooseAccess("u1", "groq", deps);

    expect(saved()?.order).toEqual(["groq", "cloudflare", "own", "operator"]);
  });

  it("goes back to Auto", async () => {
    const { deps, saved } = setUp({
      order: ["own", "operator", "cloudflare", "groq"],
      inactive: [],
      preferred: "groq",
    });

    expect(await chooseAccess("u1", "auto", deps)).toBe("saved");

    expect(saved()?.preferred).toBeUndefined();
  });

  it("refuses anything that is not Auto or an access", async () => {
    const { deps, saved } = setUp();

    expect(await chooseAccess("u1", "openai", deps)).toBe("invalid");
    expect(await chooseAccess("u1", 3, deps)).toBe("invalid");
    expect(saved()).toBeNull();
  });

  it("reports an order of the admin that is not complete", async () => {
    const { deps, saved } = setUp(null, ["groq"]);

    expect(await chooseAccess("u1", "groq", deps)).toBe("unavailable");
    expect(saved()).toBeNull();
  });

  it("reports a failure to save", async () => {
    const { deps } = setUp();
    deps.preferences.save = async () => {
      throw new Error("down");
    };

    expect(await chooseAccess("u1", "groq", deps)).toBe("unavailable");
  });
});

describe("the pick survives the other changes", () => {
  const picked: AccessPreferences = {
    order: ["own", "operator", "cloudflare", "groq"],
    inactive: [],
    preferred: "groq",
  };

  it("when an access is switched off", async () => {
    const { deps, saved } = setUp(picked);

    await setAccessActive("u1", "operator", false, deps);

    expect(saved()?.preferred).toBe("groq");
  });

  it("when the order changes", async () => {
    const { deps, saved } = setUp(picked);

    await setAccessOrder("u1", ["groq", "cloudflare", "operator", "own"], deps);

    expect(saved()?.preferred).toBe("groq");
  });
});
