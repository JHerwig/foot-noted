import { describe, expect, it } from "vitest";
import type { Access, AccessPreferences } from "../domain/preferences";
import { setAccessActive, type SetActiveDeps } from "./set-access-active";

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

describe("setAccessActive", () => {
  it("switches an access off and keeps the default order for a user who never chose", async () => {
    const { deps, saved } = setUp();

    expect(await setAccessActive("u1", "groq", false, deps)).toBe("saved");

    expect(saved()).toEqual({
      order: ["own", "operator", "cloudflare", "groq"],
      inactive: ["groq"],
    });
  });

  it("starts from the order of the admin for a user who never chose", async () => {
    const { deps, saved } = setUp(null, ["groq", "cloudflare", "own", "operator"]);

    await setAccessActive("u1", "own", false, deps);

    expect(saved()?.order).toEqual(["groq", "cloudflare", "own", "operator"]);
  });

  it("switches an access on again and changes nothing else", async () => {
    const { deps, saved } = setUp({
      order: ["groq", "own", "operator", "cloudflare"],
      inactive: ["operator", "own"],
    });

    await setAccessActive("u1", "operator", true, deps);

    expect(saved()).toEqual({
      order: ["groq", "own", "operator", "cloudflare"],
      inactive: ["own"],
    });
  });

  it("does not list an access twice when it is switched off twice", async () => {
    const { deps, saved } = setUp();

    await setAccessActive("u1", "groq", false, deps);
    await setAccessActive("u1", "groq", false, deps);

    expect(saved()?.inactive).toEqual(["groq"]);
  });

  it("refuses an access that does not exist", async () => {
    const { deps, saved } = setUp();

    expect(await setAccessActive("u1", "openai", false, deps)).toBe("invalid");
    expect(await setAccessActive("u1", "groq", "yes", deps)).toBe("invalid");
    expect(saved()).toBeNull();
  });

  it("reports a failure to read or save", async () => {
    const failing: SetActiveDeps = {
      preferences: {
        read: async () => null,
        save: async () => {
          throw new Error("down");
        },
      },
      inheritedOrder: { read: async () => null },
    };

    expect(await setAccessActive("u1", "groq", false, failing)).toBe("unavailable");
  });

  it("reports an incomplete order of the admin instead of saving it", async () => {
    const { deps, saved } = setUp(null, ["groq", "own"]);

    expect(await setAccessActive("u1", "own", false, deps)).toBe("unavailable");
    expect(saved()).toBeNull();
  });
});
