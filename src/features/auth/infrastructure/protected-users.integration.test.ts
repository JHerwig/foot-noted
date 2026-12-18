import { afterAll, describe, expect, it } from "vitest";
import { loginIdentity } from "../domain/username";
import {
  adminClient,
  anonymousClient,
  createTestUser,
  deleteCreatedUsers,
  signedInClient,
} from "@/test-support/supabase";

afterAll(deleteCreatedUsers);

async function canSignIn(username: string, password: string): Promise<boolean> {
  const { error } = await anonymousClient().auth.signInWithPassword({
    email: loginIdentity(username),
    password,
  });
  return !error;
}

describe("protected users, called directly through the Supabase APIs", () => {
  it("cannot change their password through the Auth API", async () => {
    const user = await createTestUser({ isProtected: true });
    const client = await signedInClient(user);

    const { error } = await client.auth.updateUser({ password: "a-brand-new-password-1" });

    expect(error).not.toBeNull();
    expect(await canSignIn(user.username, user.password)).toBe(true);
    expect(await canSignIn(user.username, "a-brand-new-password-1")).toBe(false);
  });

  it("cannot have password or login identity changed through the Admin API either", async () => {
    const user = await createTestUser({ isProtected: true });

    const password = await adminClient().auth.admin.updateUserById(user.id, {
      password: "another-new-password-1",
    });
    const email = await adminClient().auth.admin.updateUserById(user.id, {
      email: "other@users.invalid",
    });

    expect(password.error).not.toBeNull();
    expect(email.error).not.toBeNull();
    expect(await canSignIn(user.username, user.password)).toBe(true);
  });

  it("cannot be deleted", async () => {
    const user = await createTestUser({ isProtected: true });

    const { error } = await adminClient().auth.admin.deleteUser(user.id);

    expect(error).not.toBeNull();
    const { data } = await adminClient().from("profiles").select("id").eq("id", user.id);
    expect(data).toHaveLength(1);
  });

  it("cannot change the e-mail address in their profile", async () => {
    const user = await createTestUser({ isProtected: true });
    const client = await signedInClient(user);

    const asUser = await client
      .from("profiles")
      .update({ email: "me@example.com" })
      .eq("id", user.id);
    const asService = await adminClient()
      .from("profiles")
      .update({ email: "me@example.com" })
      .eq("id", user.id);

    expect(asUser.error).not.toBeNull();
    expect(asService.error).not.toBeNull();
  });
});

describe("admins", () => {
  it("cannot be deleted", async () => {
    const admin = await createTestUser({ role: "admin" });

    const { error } = await adminClient().auth.admin.deleteUser(admin.id);

    expect(error).not.toBeNull();
  });
});

describe("ordinary users", () => {
  it("can change their password", async () => {
    const user = await createTestUser();
    const client = await signedInClient(user);

    const { error } = await client.auth.updateUser({ password: "a-brand-new-password-2" });

    expect(error).toBeNull();
    expect(await canSignIn(user.username, "a-brand-new-password-2")).toBe(true);
  });

  it("can be deleted", async () => {
    const user = await createTestUser();

    const { error } = await adminClient().auth.admin.deleteUser(user.id);

    expect(error).toBeNull();
  });

  it("can still sign in when protected (sign-in touches the auth row)", async () => {
    const user = await createTestUser({ isProtected: true });

    expect(await canSignIn(user.username, user.password)).toBe(true);
  });
});
