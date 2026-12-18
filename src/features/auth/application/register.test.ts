import { describe, expect, it, vi } from "vitest";
import { register, type AccountGateway } from "./register";
import type { SessionGateway } from "./session";

const MAX_ACCOUNTS = 10;

function gateways(
  overrides: { account?: AccountGateway["createAccount"]; signIn?: SessionGateway["signIn"] } = {},
) {
  const account: AccountGateway = {
    createAccount: overrides.account ?? vi.fn().mockResolvedValue("created"),
  };
  const session: SessionGateway = {
    signIn: overrides.signIn ?? vi.fn().mockResolvedValue({ ok: true }),
    signOut: vi.fn(),
    getVerifiedUserId: vi.fn(),
  };
  return { account, session };
}

const valid = { username: "  Alice ", password: "correct horse" };

describe("register", () => {
  it("creates the account with the normalized username and signs the user in", async () => {
    const { account, session } = gateways();

    const result = await register(valid, { account, session, maxAccounts: MAX_ACCOUNTS });

    expect(result).toEqual({ status: "registered" });
    expect(account.createAccount).toHaveBeenCalledWith(
      { username: "alice", password: "correct horse" },
      MAX_ACCOUNTS,
    );
    expect(session.signIn).toHaveBeenCalledWith({
      email: "alice@users.invalid",
      password: "correct horse",
    });
  });

  it.each(["ab", "x".repeat(33), "bad name"])(
    "rejects the username %j with a message on the field",
    async (username) => {
      const { account, session } = gateways();

      const result = await register(
        { username, password: "correct horse" },
        { account, session, maxAccounts: MAX_ACCOUNTS },
      );

      expect(result).toMatchObject({ status: "invalid-input" });
      expect(result.status === "invalid-input" && result.fieldErrors.username).toEqual(
        expect.any(String),
      );
      expect(account.createAccount).not.toHaveBeenCalled();
    },
  );

  it.each(["short", "x".repeat(73)])("rejects the password %j", async (password) => {
    const { account, session } = gateways();

    const result = await register(
      { username: "alice", password },
      { account, session, maxAccounts: MAX_ACCOUNTS },
    );

    expect(result.status === "invalid-input" && result.fieldErrors.password).toEqual(
      expect.any(String),
    );
    expect(account.createAccount).not.toHaveBeenCalled();
  });

  it("reports both fields at once", async () => {
    const { account, session } = gateways();

    const result = await register(
      { username: "", password: "" },
      { account, session, maxAccounts: MAX_ACCOUNTS },
    );

    expect(result).toEqual({
      status: "invalid-input",
      fieldErrors: { username: expect.any(String), password: expect.any(String) },
    });
  });

  it("treats missing fields as empty", async () => {
    const { account, session } = gateways();

    expect((await register({}, { account, session, maxAccounts: MAX_ACCOUNTS })).status).toBe(
      "invalid-input",
    );
  });

  it("tells that the username is taken", async () => {
    const { account, session } = gateways({ account: vi.fn().mockResolvedValue("username-taken") });

    const result = await register(valid, { account, session, maxAccounts: MAX_ACCOUNTS });

    expect(result).toEqual({
      status: "invalid-input",
      fieldErrors: { username: "Dieser Benutzername ist bereits vergeben." },
    });
    expect(session.signIn).not.toHaveBeenCalled();
  });

  it("reports an exhausted account limit", async () => {
    const { account, session } = gateways({ account: vi.fn().mockResolvedValue("limit-reached") });

    expect(await register(valid, { account, session, maxAccounts: MAX_ACCOUNTS })).toEqual({
      status: "limit-reached",
    });
    expect(session.signIn).not.toHaveBeenCalled();
  });

  it("is unavailable when the account cannot be created", async () => {
    const { account, session } = gateways({ account: vi.fn().mockResolvedValue("unavailable") });

    expect(await register(valid, { account, session, maxAccounts: MAX_ACCOUNTS })).toEqual({
      status: "unavailable",
    });
  });

  it("is unavailable when the new account cannot be signed in", async () => {
    const { account, session } = gateways({ signIn: vi.fn().mockResolvedValue({ ok: false }) });

    expect(await register(valid, { account, session, maxAccounts: MAX_ACCOUNTS })).toEqual({
      status: "unavailable",
    });
  });
});
