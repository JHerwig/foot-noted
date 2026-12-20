import { describe, expect, it, vi } from "vitest";
import { logout } from "./logout";
import { getCurrentUserId, type SessionGateway } from "./session";

function fakeGateway(overrides: Partial<SessionGateway> = {}): SessionGateway {
  return {
    signIn: vi.fn().mockResolvedValue({ ok: true }),
    signOut: vi.fn().mockResolvedValue(undefined),
    getVerifiedUserId: vi.fn().mockResolvedValue(null),
    ...overrides,
  };
}

describe("logout", () => {
  it("ends the session through the gateway", async () => {
    const gateway = fakeGateway();

    await logout({ gateway });

    expect(gateway.signOut).toHaveBeenCalledOnce();
  });
});

describe("getCurrentUserId", () => {
  it("returns the verified user id", async () => {
    const gateway = fakeGateway({ getVerifiedUserId: vi.fn().mockResolvedValue("user-1") });

    expect(await getCurrentUserId({ gateway })).toBe("user-1");
  });

  it("returns null without a valid session", async () => {
    expect(await getCurrentUserId({ gateway: fakeGateway() })).toBeNull();
  });
});
