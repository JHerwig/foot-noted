import { describe, expect, it, vi } from "vitest";
import { login, logout } from "./login-logout";
import { getCurrentUserId, type SessionGateway } from "./session";

const placeholder = { email: "placeholder@example.test", password: "placeholder-password" };

function fakeGateway(overrides: Partial<SessionGateway> = {}): SessionGateway {
  return {
    signIn: vi.fn().mockResolvedValue({ ok: true }),
    signOut: vi.fn().mockResolvedValue(undefined),
    getVerifiedUserId: vi.fn().mockResolvedValue(null),
    ...overrides,
  };
}

describe("login", () => {
  it("signs in as the placeholder user for any non-empty input", async () => {
    const gateway = fakeGateway();

    const result = await login(
      { username: "whoever", password: "anything" },
      { gateway, placeholder },
    );

    expect(result).toEqual({ status: "signed-in" });
    expect(gateway.signIn).toHaveBeenCalledWith(placeholder);
  });

  it("never passes the entered credentials on", async () => {
    const gateway = fakeGateway();

    await login({ username: "alice", password: "s3cret" }, { gateway, placeholder });

    expect(JSON.stringify(vi.mocked(gateway.signIn).mock.calls)).not.toMatch(/alice|s3cret/);
  });

  it.each([
    { input: { username: "", password: "x" }, field: "username" },
    { input: { username: "   ", password: "x" }, field: "username" },
    { input: { username: "x", password: "" }, field: "password" },
    { input: { username: "x", password: " \t " }, field: "password" },
  ])("rejects $input with a message on $field and does not sign in", async ({ input, field }) => {
    const gateway = fakeGateway();

    const result = await login(input, { gateway, placeholder });

    expect(result).toMatchObject({ status: "invalid-input" });
    expect(result.status === "invalid-input" && result.fieldErrors[field as "username"]).toEqual(
      expect.any(String),
    );
    expect(gateway.signIn).not.toHaveBeenCalled();
  });

  it("reports both fields when both are empty", async () => {
    const result = await login(
      { username: "", password: "" },
      { gateway: fakeGateway(), placeholder },
    );

    expect(result).toEqual({
      status: "invalid-input",
      fieldErrors: { username: expect.any(String), password: expect.any(String) },
    });
  });

  it("treats missing fields as empty", async () => {
    const result = await login({}, { gateway: fakeGateway(), placeholder });

    expect(result.status).toBe("invalid-input");
  });

  it("is unavailable when the session cannot be created", async () => {
    const gateway = fakeGateway({ signIn: vi.fn().mockResolvedValue({ ok: false }) });

    const result = await login({ username: "a", password: "b" }, { gateway, placeholder });

    expect(result).toEqual({ status: "unavailable" });
  });
});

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
