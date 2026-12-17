import { describe, expect, it, vi } from "vitest";
import {
  authenticate,
  getCurrentUser,
  type CurrentUser,
  type PasswordAuthenticator,
  type UserGateway,
} from "./authenticate";

function authenticatorReturning(
  outcome: Awaited<ReturnType<PasswordAuthenticator["authenticate"]>>,
) {
  return { authenticate: vi.fn().mockResolvedValue(outcome) } satisfies PasswordAuthenticator;
}

describe("authenticate", () => {
  it("signs in with the identity derived from the normalized username", async () => {
    const authenticator = authenticatorReturning("signed-in");

    const result = await authenticate(
      { username: "  Alice ", password: "pw-123456" },
      { authenticator },
    );

    expect(result).toEqual({ status: "signed-in" });
    expect(authenticator.authenticate).toHaveBeenCalledWith({
      email: "alice@users.invalid",
      password: "pw-123456",
    });
  });

  it.each([
    [{ username: "", password: "x" }, "username"],
    [{ username: "   ", password: "x" }, "username"],
    [{ username: "alice", password: "" }, "password"],
    [{ username: "alice", password: " \t" }, "password"],
    [{}, "username"],
  ])("rejects %j with a message on %s without asking the server", async (input, field) => {
    const authenticator = authenticatorReturning("signed-in");

    const result = await authenticate(input, { authenticator });

    expect(result.status === "invalid-input" && result.fieldErrors[field as "username"]).toEqual(
      expect.any(String),
    );
    expect(authenticator.authenticate).not.toHaveBeenCalled();
  });

  it("reports both fields when both are empty", async () => {
    const result = await authenticate(
      { username: "", password: "" },
      {
        authenticator: authenticatorReturning("signed-in"),
      },
    );

    expect(result).toEqual({
      status: "invalid-input",
      fieldErrors: { username: expect.any(String), password: expect.any(String) },
    });
  });

  it("does not tell an unknown user from a wrong password", async () => {
    const result = await authenticate(
      { username: "nobody", password: "wrong-password" },
      {
        authenticator: authenticatorReturning("invalid-credentials"),
      },
    );

    expect(result).toEqual({ status: "invalid-credentials" });
  });

  it("treats a username that could never exist like wrong credentials", async () => {
    const authenticator = authenticatorReturning("signed-in");

    const result = await authenticate(
      { username: "no spaces allowed", password: "pw" },
      { authenticator },
    );

    expect(result).toEqual({ status: "invalid-credentials" });
    expect(authenticator.authenticate).not.toHaveBeenCalled();
  });

  it("is unavailable when the auth server fails", async () => {
    const result = await authenticate(
      { username: "alice", password: "pw" },
      {
        authenticator: authenticatorReturning("unavailable"),
      },
    );

    expect(result).toEqual({ status: "unavailable" });
  });
});

describe("getCurrentUser", () => {
  const alice: CurrentUser = { id: "u1", username: "alice", role: "user" };

  it("returns the user of the gateway", async () => {
    const users: UserGateway = { getCurrentUser: vi.fn().mockResolvedValue(alice) };

    expect(await getCurrentUser({ users })).toEqual(alice);
  });

  it("returns null without a session", async () => {
    const users: UserGateway = { getCurrentUser: vi.fn().mockResolvedValue(null) };

    expect(await getCurrentUser({ users })).toBeNull();
  });
});
