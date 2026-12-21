import { describe, expect, it } from "vitest";
import {
  deleteUserNotebook,
  listUserNotebooks,
  type NotebookCleanup,
  type NotebookDirectory,
  type NotebookOverview,
} from "./manage-notebooks";
import type { UserDirectory, UserOverview } from "./manage-users";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const NOTEBOOK_ID = "44444444-4444-4444-8444-444444444444";
const ADMIN_NOTEBOOK_ID = "55555555-5555-4555-8555-555555555555";

const base = { notebookCount: 0, storageBytes: 0, lastSignInAt: null, operatorKeyApproved: false };
const USERS: UserOverview[] = [
  { ...base, id: ADMIN_ID, username: "admin", role: "admin", isProtected: true },
  { ...base, id: USER_ID, username: "anna", role: "user", isProtected: false },
];

const row = (number: number, lastQuestionAt: Date | null): NotebookOverview => ({
  id: `00000000-0000-4000-8000-00000000000${number}`,
  number,
  sourceCount: 1,
  storageBytes: 10,
  lastQuestionAt,
});

type Failure = "users" | "list" | "owner" | "files" | "remove";

function setUp(notebooks: NotebookOverview[] = [], failWith?: Failure) {
  const calls: string[] = [];
  const owners = new Map([
    [NOTEBOOK_ID, USER_ID],
    [ADMIN_NOTEBOOK_ID, ADMIN_ID],
  ]);
  const users: Pick<UserDirectory, "list"> = {
    async list() {
      if (failWith === "users") throw new Error("down");
      return USERS;
    },
  };
  const directory: NotebookDirectory = {
    async listNotebooks() {
      if (failWith === "list") throw new Error("down");
      return notebooks;
    },
    async notebookOwner(id) {
      if (failWith === "owner") throw new Error("down");
      return owners.get(id) ?? null;
    },
    async removeNotebook(id) {
      if (failWith === "remove") throw new Error("down");
      calls.push(`remove:${id}`);
    },
  };
  const cleanup: NotebookCleanup = {
    async filesOf(id) {
      if (failWith === "files") throw new Error("down");
      calls.push(`files:${id}`);
      return ["a/b.pdf"];
    },
    async removeFiles(paths) {
      calls.push(`removeFiles:${paths.join(",")}`);
    },
  };
  return { users, directory, cleanup, calls };
}

const admin = { role: "admin" } as const;
const normal = { role: "user" } as const;

describe("listUserNotebooks", () => {
  it("lists the newest question first and notebooks without a question last", async () => {
    const old = row(1, new Date("2026-01-01"));
    const none = row(2, null);
    const recent = row(3, new Date("2026-06-01"));
    const { users, directory } = setUp([old, none, recent]);

    const result = await listUserNotebooks(admin, USER_ID, { users, directory });

    expect(result).toEqual({ status: "ok", notebooks: [recent, old, none] });
  });

  it("keeps the order of creation for notebooks without a question", async () => {
    const first = row(1, null);
    const second = row(2, null);
    const { users, directory } = setUp([first, second]);

    const result = await listUserNotebooks(admin, USER_ID, { users, directory });

    expect(result).toEqual({ status: "ok", notebooks: [first, second] });
  });

  it("is forbidden for an ordinary user", async () => {
    const { users, directory } = setUp();

    expect(await listUserNotebooks(normal, USER_ID, { users, directory })).toEqual({
      status: "forbidden",
    });
  });

  it("does not know an invalid or missing user", async () => {
    const { users, directory } = setUp();

    expect(await listUserNotebooks(admin, "nope", { users, directory })).toEqual({
      status: "not-found",
    });
    expect(
      await listUserNotebooks(admin, "99999999-9999-4999-8999-999999999999", { users, directory }),
    ).toEqual({ status: "not-found" });
  });

  it("does not open the notebooks of an admin", async () => {
    const { users, directory } = setUp([row(1, null)]);

    expect(await listUserNotebooks(admin, ADMIN_ID, { users, directory })).toEqual({
      status: "not-allowed",
    });
  });

  it("reports an unavailable database", async () => {
    for (const failWith of ["users", "list"] as const) {
      const { users, directory } = setUp([], failWith);

      expect(await listUserNotebooks(admin, USER_ID, { users, directory })).toEqual({
        status: "unavailable",
      });
    }
  });
});

describe("deleteUserNotebook", () => {
  it("removes the notebook and then its files", async () => {
    const { users, directory, cleanup, calls } = setUp();

    const result = await deleteUserNotebook(admin, NOTEBOOK_ID, { users, directory, cleanup });

    expect(result).toEqual({ status: "done" });
    expect(calls).toEqual([`files:${NOTEBOOK_ID}`, `remove:${NOTEBOOK_ID}`, "removeFiles:a/b.pdf"]);
  });

  it("is forbidden for an ordinary user and removes nothing", async () => {
    const { users, directory, cleanup, calls } = setUp();

    const result = await deleteUserNotebook(normal, NOTEBOOK_ID, { users, directory, cleanup });

    expect(result).toEqual({ status: "forbidden" });
    expect(calls).toEqual([]);
  });

  it("refuses the notebook of an admin, such as the shared demo", async () => {
    const { users, directory, cleanup, calls } = setUp();

    const result = await deleteUserNotebook(admin, ADMIN_NOTEBOOK_ID, {
      users,
      directory,
      cleanup,
    });

    expect(result).toEqual({ status: "not-allowed" });
    expect(calls).toEqual([]);
  });

  it("does not know a tampered or vanished notebook", async () => {
    const { users, directory, cleanup, calls } = setUp();

    for (const id of ["nope", "99999999-9999-4999-8999-999999999999"]) {
      expect(await deleteUserNotebook(admin, id, { users, directory, cleanup })).toEqual({
        status: "not-found",
      });
    }
    expect(calls).toEqual([]);
  });

  it("keeps everything when it cannot read the files or the database", async () => {
    for (const failWith of ["users", "owner", "files", "remove"] as const) {
      const { users, directory, cleanup, calls } = setUp([], failWith);

      const result = await deleteUserNotebook(admin, NOTEBOOK_ID, { users, directory, cleanup });

      expect(result).toEqual({ status: "unavailable" });
      expect(calls).not.toContain("removeFiles:a/b.pdf");
    }
  });
});
