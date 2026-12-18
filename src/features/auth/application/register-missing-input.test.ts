import { describe, expect, it, vi } from "vitest";
import { register } from "./register";

describe("register without any input", () => {
  it("treats missing form data like empty fields instead of failing", async () => {
    const account = { createAccount: vi.fn() };
    const session = { signIn: vi.fn(), signOut: vi.fn(), getVerifiedUserId: vi.fn() };

    const result = await register(undefined, { account, session, maxAccounts: 10 });

    expect(result.status).toBe("invalid-input");
    expect(account.createAccount).not.toHaveBeenCalled();
  });
});
