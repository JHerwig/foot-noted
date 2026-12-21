import { describe, expect, it } from "vitest";
import { DEFAULT_ACCESS_SETTINGS, type AccessSettings } from "../domain/access";
import { usableSharedAccesses, type AccessDeps } from "./usable-accesses";

function deps(overrides: Partial<AccessDeps> = {}): AccessDeps {
  return {
    settings: { read: async () => DEFAULT_ACCESS_SETTINGS },
    approvals: { isApproved: async () => false },
    operatorKey: { isAvailable: async () => true },
    ...overrides,
  };
}

const user = { id: "u1", role: "user" } as const;
const admin = { id: "a1", role: "admin" } as const;

describe("usableSharedAccesses", () => {
  it("gives a user without approval only the accesses that are open to all", async () => {
    expect(await usableSharedAccesses(user, deps())).toEqual({
      status: "ok",
      accesses: ["cloudflare", "groq"],
    });
  });

  it("adds the key of the operator once the user is approved", async () => {
    const result = await usableSharedAccesses(
      user,
      deps({ approvals: { isApproved: async () => true } }),
    );

    expect(result).toEqual({ status: "ok", accesses: ["operator", "cloudflare", "groq"] });
  });

  it("takes an access away from users without approval when the admin restricts it", async () => {
    const restricted: AccessSettings = { ...DEFAULT_ACCESS_SETTINGS, groq: "approved" };

    expect(
      await usableSharedAccesses(user, deps({ settings: { read: async () => restricted } })),
    ).toEqual({ status: "ok", accesses: ["cloudflare"] });
  });

  it("opens the key of the operator to all when the admin says so", async () => {
    const open: AccessSettings = { ...DEFAULT_ACCESS_SETTINGS, operator: "all" };

    expect(
      await usableSharedAccesses(user, deps({ settings: { read: async () => open } })),
    ).toEqual({ status: "ok", accesses: ["operator", "cloudflare", "groq"] });
  });

  it("lets the admin use everything that is available", async () => {
    expect(await usableSharedAccesses(admin, deps())).toEqual({
      status: "ok",
      accesses: ["operator", "cloudflare", "groq"],
    });
  });

  it("does not offer the key of the operator while the admin has no key stored", async () => {
    const noKey = deps({
      approvals: { isApproved: async () => true },
      operatorKey: { isAvailable: async () => false },
    });

    expect(await usableSharedAccesses(user, noKey)).toEqual({
      status: "ok",
      accesses: ["cloudflare", "groq"],
    });
    expect(await usableSharedAccesses(admin, noKey)).toEqual({
      status: "ok",
      accesses: ["cloudflare", "groq"],
    });
  });

  it("does not look for an approval or a key it does not need", async () => {
    let asked = 0;
    const counting = deps({
      approvals: {
        isApproved: async () => {
          asked += 1;
          return true;
        },
      },
      operatorKey: {
        isAvailable: async () => {
          asked += 1;
          return true;
        },
      },
    });

    await usableSharedAccesses(admin, counting);

    expect(asked).toBe(1);
  });

  it("gives nothing when a read fails, instead of guessing", async () => {
    const broken = deps({
      settings: {
        read: async () => {
          throw new Error("down");
        },
      },
    });

    expect(await usableSharedAccesses(user, broken)).toEqual({ status: "unavailable" });
  });
});
