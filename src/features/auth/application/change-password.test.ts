import { describe, expect, it, vi } from "vitest";
import type { PasswordAuthenticator, UserGateway } from "./authenticate";
import {
  changePassword,
  type CredentialGateway,
  type ProfileDetails,
  type ProfileGateway,
} from "./profile";

function profileGateway(
  details: ProfileDetails | null,
  update: "updated" | "unavailable" = "updated",
) {
  const gateway: ProfileGateway = {
    getDetails: vi.fn().mockResolvedValue(details),
    updateEmail: vi.fn().mockResolvedValue(update),
  };
  return gateway;
}

const ordinary: ProfileDetails = { email: null, isProtected: false };
const protectedProfile: ProfileDetails = { email: null, isProtected: true };

function passwordDeps(
  overrides: {
    details?: ProfileDetails | null;
    authenticate?: PasswordAuthenticator["authenticate"];
    change?: CredentialGateway["changePassword"];
    username?: string | null;
  } = {},
) {
  const authenticator: PasswordAuthenticator = {
    authenticate: overrides.authenticate ?? vi.fn().mockResolvedValue("signed-in"),
  };
  const credentials: CredentialGateway = {
    changePassword: overrides.change ?? vi.fn().mockResolvedValue("changed"),
  };
  const users: UserGateway = {
    getCurrentUser: vi
      .fn()
      .mockResolvedValue(
        overrides.username === null
          ? null
          : { id: "u1", username: overrides.username ?? "alice", role: "user" },
      ),
  };
  const profile = profileGateway(overrides.details === undefined ? ordinary : overrides.details);
  return { authenticator, credentials, users, profile };
}

const validChange = { currentPassword: "old password", newPassword: "new password" };

describe("changePassword", () => {
  it("checks the current password for this user, then sets the new one", async () => {
    const ctx = passwordDeps();

    const result = await changePassword(validChange, ctx);

    expect(result).toEqual({ status: "changed" });
    expect(ctx.authenticator.authenticate).toHaveBeenCalledWith({
      email: "alice@users.invalid",
      password: "old password",
    });
    expect(ctx.credentials.changePassword).toHaveBeenCalledWith("new password");
  });

  it("rejects a wrong current password and leaves the password alone", async () => {
    const ctx = passwordDeps({ authenticate: vi.fn().mockResolvedValue("invalid-credentials") });

    const result = await changePassword(validChange, ctx);

    expect(result).toEqual({
      status: "invalid-input",
      fieldErrors: { currentPassword: "Das aktuelle Passwort stimmt nicht." },
    });
    expect(ctx.credentials.changePassword).not.toHaveBeenCalled();
  });

  it("applies the registration rules to the new password", async () => {
    const ctx = passwordDeps();

    const tooShort = await changePassword({ ...validChange, newPassword: "short" }, ctx);
    const tooLong = await changePassword({ ...validChange, newPassword: "ä".repeat(37) }, ctx);

    expect(tooShort).toEqual({
      status: "invalid-input",
      fieldErrors: { newPassword: "Das Passwort braucht mindestens 8 Zeichen." },
    });
    expect(tooLong).toEqual({
      status: "invalid-input",
      fieldErrors: { newPassword: "Das Passwort darf höchstens 72 Bytes lang sein." },
    });
    expect(ctx.credentials.changePassword).not.toHaveBeenCalled();
  });

  it("rejects a new password that equals the current one", async () => {
    const ctx = passwordDeps();

    const result = await changePassword(
      { currentPassword: "same password", newPassword: "same password" },
      ctx,
    );

    expect(result).toEqual({
      status: "invalid-input",
      fieldErrors: { newPassword: "Das neue Passwort muss sich vom aktuellen unterscheiden." },
    });
    expect(ctx.credentials.changePassword).not.toHaveBeenCalled();
  });

  it("asks for the current password when it is empty", async () => {
    const ctx = passwordDeps();

    const result = await changePassword({ ...validChange, currentPassword: "" }, ctx);

    expect(result).toEqual({
      status: "invalid-input",
      fieldErrors: { currentPassword: "Bitte gib dein aktuelles Passwort ein." },
    });
    expect(ctx.authenticator.authenticate).not.toHaveBeenCalled();
  });

  it("reports both field errors at once", async () => {
    const ctx = passwordDeps();

    const result = await changePassword({ currentPassword: "", newPassword: "x" }, ctx);

    expect(result.status).toBe("invalid-input");
    expect(result).toHaveProperty("fieldErrors.currentPassword");
    expect(result).toHaveProperty("fieldErrors.newPassword");
  });

  it("treats missing fields like empty ones", async () => {
    const ctx = passwordDeps();

    expect((await changePassword(undefined, ctx)).status).toBe("invalid-input");
  });

  it("refuses protected accounts before checking anything", async () => {
    const ctx = passwordDeps({ details: protectedProfile });

    expect(await changePassword(validChange, ctx)).toEqual({ status: "protected" });
    expect(ctx.authenticator.authenticate).not.toHaveBeenCalled();
    expect(ctx.credentials.changePassword).not.toHaveBeenCalled();
  });

  it.each([
    ["no profile", () => ({ details: null })],
    ["no signed-in user", () => ({ username: null })],
    ["a failing check", () => ({ authenticate: vi.fn().mockResolvedValue("unavailable") })],
    ["a failing update", () => ({ change: vi.fn().mockResolvedValue("unavailable") })],
  ])("is unavailable with %s", async (_label, makeOverrides) => {
    expect(await changePassword(validChange, passwordDeps(makeOverrides()))).toEqual({
      status: "unavailable",
    });
  });
});
