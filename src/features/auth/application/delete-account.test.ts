import { describe, expect, it, vi } from "vitest";
import type { CurrentUser, UserGateway } from "./authenticate";
import { deleteAccount, type AccountRemovalGateway } from "./delete-account";
import type { ProfileDetails, ProfileGateway } from "./profile";
import type { SessionGateway } from "./session";

type Setup = {
  user?: CurrentUser | null;
  details?: ProfileDetails | null;
  removal?: "deleted" | "unavailable";
};

function setup({ user, details, removal = "deleted" }: Setup = {}) {
  const users: UserGateway = {
    getCurrentUser: vi
      .fn()
      .mockResolvedValue(user === undefined ? { id: "u1", username: "alice", role: "user" } : user),
  };
  const profile: ProfileGateway = {
    getDetails: vi
      .fn()
      .mockResolvedValue(details === undefined ? { email: null, isProtected: false } : details),
    updateEmail: vi.fn(),
  };
  const accounts: AccountRemovalGateway = { deleteAccount: vi.fn().mockResolvedValue(removal) };
  const session: SessionGateway = {
    signIn: vi.fn(),
    signOut: vi.fn().mockResolvedValue(undefined),
    getVerifiedUserId: vi.fn(),
  };
  return { users, profile, accounts, session };
}

describe("deleteAccount", () => {
  it("deletes the signed-in user's account and signs them out", async () => {
    const ctx = setup();

    expect(await deleteAccount(ctx)).toEqual({ status: "deleted" });
    expect(ctx.accounts.deleteAccount).toHaveBeenCalledWith("u1");
    expect(ctx.session.signOut).toHaveBeenCalledOnce();
  });

  it("refuses admins without deleting anything", async () => {
    const ctx = setup({ user: { id: "a1", username: "admin", role: "admin" } });

    expect(await deleteAccount(ctx)).toEqual({ status: "not-allowed" });
    expect(ctx.accounts.deleteAccount).not.toHaveBeenCalled();
    expect(ctx.session.signOut).not.toHaveBeenCalled();
  });

  it("refuses protected accounts without deleting anything", async () => {
    const ctx = setup({ details: { email: null, isProtected: true } });

    expect(await deleteAccount(ctx)).toEqual({ status: "not-allowed" });
    expect(ctx.accounts.deleteAccount).not.toHaveBeenCalled();
  });

  const unavailableCases: [string, Setup][] = [
    ["no signed-in user", { user: null }],
    ["no profile", { details: null }],
    ["a failing deletion", { removal: "unavailable" }],
  ];
  for (const [label, overrides] of unavailableCases) {
    it(`is unavailable with ${label} and keeps the session`, async () => {
      const ctx = setup(overrides);

      expect(await deleteAccount(ctx)).toEqual({ status: "unavailable" });
      expect(ctx.session.signOut).not.toHaveBeenCalled();
    });
  }
});
