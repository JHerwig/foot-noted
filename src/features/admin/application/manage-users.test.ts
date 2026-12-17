import { describe, expect, it } from "vitest";
import {
  deleteUser,
  listUsers,
  setOperatorKeyApproval,
  setProtection,
  type UserDirectory,
  type UserOverview,
} from "./manage-users";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const PROTECTED_ID = "33333333-3333-4333-8333-333333333333";

const base = { notebookCount: 0, storageBytes: 0, lastSignInAt: null, operatorKeyApproved: false };
const USERS: UserOverview[] = [
  { ...base, id: ADMIN_ID, username: "admin", role: "admin", isProtected: true },
  { ...base, id: USER_ID, username: "anna", role: "user", isProtected: false },
  { ...base, id: PROTECTED_ID, username: "test", role: "user", isProtected: true },
];

function setUp(failWith?: "list" | "write") {
  const calls: string[] = [];
  const directory: UserDirectory = {
    async list() {
      if (failWith === "list") throw new Error("down");
      return USERS;
    },
    async setOperatorKeyApproved(id, approved) {
      if (failWith === "write") throw new Error("down");
      calls.push(`approve:${id}:${approved}`);
    },
    async setProtected(id, isProtected) {
      if (failWith === "write") throw new Error("down");
      calls.push(`protect:${id}:${isProtected}`);
    },
    async remove(id) {
      if (failWith === "write") throw new Error("down");
      calls.push(`remove:${id}`);
    },
  };
  return { directory, calls };
}

const admin = { role: "admin" } as const;
const user = { role: "user" } as const;

describe("listUsers", () => {
  it("lists the users for an admin", async () => {
    expect(await listUsers(admin, setUp().directory)).toEqual({ status: "ok", users: USERS });
  });

  it("refuses everyone else", async () => {
    expect(await listUsers(user, setUp().directory)).toEqual({ status: "forbidden" });
  });

  it("reports a directory that fails", async () => {
    expect(await listUsers(admin, setUp("list").directory)).toEqual({ status: "unavailable" });
  });
});

describe("setOperatorKeyApproval", () => {
  it("gives and withdraws the approval", async () => {
    const { directory, calls } = setUp();

    expect(await setOperatorKeyApproval(admin, USER_ID, true, directory)).toEqual({
      status: "done",
    });
    expect(await setOperatorKeyApproval(admin, USER_ID, false, directory)).toEqual({
      status: "done",
    });
    expect(calls).toEqual([`approve:${USER_ID}:true`, `approve:${USER_ID}:false`]);
  });

  it("is refused for an ordinary user, who changes nothing", async () => {
    const { directory, calls } = setUp();

    expect(await setOperatorKeyApproval(user, USER_ID, true, directory)).toEqual({
      status: "forbidden",
    });
    expect(calls).toEqual([]);
  });

  it("does not know a user that does not exist or an id that is none", async () => {
    const { directory } = setUp();

    expect(
      await setOperatorKeyApproval(admin, "99999999-9999-4999-8999-999999999999", true, directory),
    ).toEqual({ status: "not-found" });
    expect(await setOperatorKeyApproval(admin, "../x", true, directory)).toEqual({
      status: "not-found",
    });
  });

  it("reports a write that fails", async () => {
    expect(await setOperatorKeyApproval(admin, USER_ID, true, setUp("write").directory)).toEqual({
      status: "unavailable",
    });
  });
});

describe("setProtection", () => {
  it("protects and unprotects a user", async () => {
    const { directory, calls } = setUp();

    await setProtection(admin, USER_ID, true, directory);
    await setProtection(admin, PROTECTED_ID, false, directory);

    expect(calls).toEqual([`protect:${USER_ID}:true`, `protect:${PROTECTED_ID}:false`]);
  });

  it("is refused for an ordinary user", async () => {
    expect(await setProtection(user, USER_ID, true, setUp().directory)).toEqual({
      status: "forbidden",
    });
  });
});

describe("deleteUser", () => {
  it("deletes an ordinary user", async () => {
    const { directory, calls } = setUp();

    expect(await deleteUser(admin, USER_ID, directory)).toEqual({ status: "done" });
    expect(calls).toEqual([`remove:${USER_ID}`]);
  });

  it("does not delete an admin or a protected user", async () => {
    const { directory, calls } = setUp();

    expect(await deleteUser(admin, ADMIN_ID, directory)).toEqual({ status: "not-allowed" });
    expect(await deleteUser(admin, PROTECTED_ID, directory)).toEqual({ status: "not-allowed" });
    expect(calls).toEqual([]);
  });

  it("is refused for an ordinary user", async () => {
    const { directory, calls } = setUp();

    expect(await deleteUser(user, USER_ID, directory)).toEqual({ status: "forbidden" });
    expect(calls).toEqual([]);
  });
});
