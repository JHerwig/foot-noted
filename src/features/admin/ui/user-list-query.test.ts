import { describe, expect, it } from "vitest";
import type { UserOverview } from "../application/manage-users";
import {
  DEFAULT_QUERY,
  hasActiveFilter,
  pageOfUsers,
  parseUserListQuery,
  serializeUserListQuery,
  toggleSort,
  USERS_PER_PAGE,
  type UserListQuery,
} from "./user-list-query";

function user(name: string, overrides: Partial<UserOverview> = {}): UserOverview {
  return {
    id: name,
    username: name,
    role: "user",
    isProtected: false,
    operatorKeyApproved: false,
    notebookCount: 0,
    storageBytes: 0,
    lastSignInAt: null,
    ...overrides,
  };
}

const query = (overrides: Partial<UserListQuery> = {}): UserListQuery => ({
  ...DEFAULT_QUERY,
  ...overrides,
});

const names = (users: UserOverview[]) => users.map((entry) => entry.username);

describe("parseUserListQuery", () => {
  it("falls back to the defaults for an empty URL", () => {
    expect(parseUserListQuery(new URLSearchParams())).toEqual(DEFAULT_QUERY);
  });

  it("reads valid values", () => {
    const params = new URLSearchParams(
      "q=an&approved=yes&protected=no&sort=storage&dir=desc&page=3&nbSort=sources&nbDir=asc",
    );

    expect(parseUserListQuery(params)).toEqual({
      q: "an",
      approved: "yes",
      protected: "no",
      sort: "storage",
      dir: "desc",
      page: 3,
      nbSort: "sources",
      nbDir: "asc",
    });
  });

  it("replaces each invalid value by its default and keeps the valid ones", () => {
    const params = new URLSearchParams(
      "approved=maybe&sort=password&dir=up&page=-2&nbSort=name&nbDir=x&protected=yes",
    );

    expect(parseUserListQuery(params)).toEqual({ ...DEFAULT_QUERY, protected: "yes" });
  });

  it.each(["abc", "1.5", "0", ""])("falls back to page 1 for page=%s", (page) => {
    expect(parseUserListQuery(new URLSearchParams({ page })).page).toBe(1);
  });

  it("falls back to an empty text filter when it is far too long", () => {
    expect(parseUserListQuery(new URLSearchParams({ q: "x".repeat(500) })).q).toBe("");
  });
});

describe("serializeUserListQuery", () => {
  it("writes nothing for the defaults", () => {
    expect(serializeUserListQuery(DEFAULT_QUERY)).toBe("");
  });

  it("writes only what differs and reads it back", () => {
    const changed = query({ q: "an", sort: "lastLogin", dir: "desc", page: 2 });

    const text = serializeUserListQuery(changed);

    expect(text).toBe("q=an&sort=lastLogin&dir=desc&page=2");
    expect(parseUserListQuery(new URLSearchParams(text))).toEqual(changed);
  });
});

describe("hasActiveFilter", () => {
  it("is false for the defaults and true for any single filter", () => {
    expect(hasActiveFilter(DEFAULT_QUERY)).toBe(false);
    expect(hasActiveFilter(query({ q: "a" }))).toBe(true);
    expect(hasActiveFilter(query({ q: "  " }))).toBe(false);
    expect(hasActiveFilter(query({ approved: "no" }))).toBe(true);
    expect(hasActiveFilter(query({ protected: "yes" }))).toBe(true);
  });
});

describe("toggleSort", () => {
  it("flips the direction of the active column", () => {
    expect(toggleSort({ key: "storage", dir: "asc" }, "storage")).toEqual({
      key: "storage",
      dir: "desc",
    });
    expect(toggleSort({ key: "storage", dir: "desc" }, "storage")).toEqual({
      key: "storage",
      dir: "asc",
    });
  });

  it("starts another column ascending", () => {
    expect(toggleSort({ key: "storage", dir: "desc" }, "username")).toEqual({
      key: "username",
      dir: "asc",
    });
  });
});

describe("pageOfUsers", () => {
  const all = [
    user("carla", {
      notebookCount: 1,
      storageBytes: 300,
      lastSignInAt: new Date("2026-01-02"),
      operatorKeyApproved: true,
    }),
    user("anna", { notebookCount: 3, storageBytes: 100, lastSignInAt: new Date("2026-03-01") }),
    user("Berta", { notebookCount: 3, storageBytes: 200, isProtected: true }),
  ];

  it("sorts by nickname, ignoring case, in both directions", () => {
    expect(names(pageOfUsers(all, query()).users)).toEqual(["anna", "Berta", "carla"]);
    expect(names(pageOfUsers(all, query({ dir: "desc" })).users)).toEqual([
      "carla",
      "Berta",
      "anna",
    ]);
  });

  it("sorts by notebooks and breaks ties by nickname", () => {
    expect(names(pageOfUsers(all, query({ sort: "notebooks", dir: "desc" })).users)).toEqual([
      "anna",
      "Berta",
      "carla",
    ]);
    expect(names(pageOfUsers(all, query({ sort: "notebooks" })).users)).toEqual([
      "carla",
      "anna",
      "Berta",
    ]);
  });

  it("sorts by storage", () => {
    expect(names(pageOfUsers(all, query({ sort: "storage", dir: "desc" })).users)).toEqual([
      "carla",
      "Berta",
      "anna",
    ]);
  });

  it("sorts by last login and puts users who never signed in last in both directions", () => {
    expect(names(pageOfUsers(all, query({ sort: "lastLogin" })).users)).toEqual([
      "carla",
      "anna",
      "Berta",
    ]);
    expect(names(pageOfUsers(all, query({ sort: "lastLogin", dir: "desc" })).users)).toEqual([
      "anna",
      "carla",
      "Berta",
    ]);
  });

  it("orders several users who never signed in by nickname", () => {
    const never = [user("zoe"), user("amy")];

    expect(names(pageOfUsers(never, query({ sort: "lastLogin" })).users)).toEqual(["amy", "zoe"]);
  });

  it("filters by nickname ignoring case", () => {
    expect(names(pageOfUsers(all, query({ q: "ER" })).users)).toEqual(["Berta"]);
  });

  it("filters by approval and protection, alone and combined", () => {
    expect(names(pageOfUsers(all, query({ approved: "yes" })).users)).toEqual(["carla"]);
    expect(names(pageOfUsers(all, query({ approved: "no" })).users)).toEqual(["anna", "Berta"]);
    expect(names(pageOfUsers(all, query({ protected: "yes" })).users)).toEqual(["Berta"]);
    expect(names(pageOfUsers(all, query({ approved: "no", protected: "no" })).users)).toEqual([
      "anna",
    ]);
    expect(pageOfUsers(all, query({ approved: "yes", protected: "yes" })).users).toEqual([]);
  });

  it("counts users, the total and the matching ones", () => {
    const result = pageOfUsers(all, query({ q: "a" }));

    expect(result).toMatchObject({ total: 3, matching: 3, page: 1, pageCount: 1 });
    expect(pageOfUsers(all, query({ q: "carla" }))).toMatchObject({ total: 3, matching: 1 });
  });

  describe("pagination", () => {
    const many = Array.from({ length: 23 }, (_, index) =>
      user(`user${String(index).padStart(2, "0")}`),
    );

    it("shows 10 users per page", () => {
      expect(USERS_PER_PAGE).toBe(10);
      const second = pageOfUsers(many, query({ page: 2 }));

      expect(second.pageCount).toBe(3);
      expect(names(second.users)).toEqual(many.slice(10, 20).map((entry) => entry.username));
      expect(pageOfUsers(many, query({ page: 3 })).users).toHaveLength(3);
    });

    it("moves to the last page when the page is out of range", () => {
      expect(pageOfUsers(many, query({ page: 99 })).page).toBe(3);
    });

    it("sorts and filters before it cuts the pages", () => {
      const result = pageOfUsers(many, query({ q: "user2", page: 1 }));

      expect(result.matching).toBe(3);
      expect(result.pageCount).toBe(1);
    });

    it("has one empty page without any user", () => {
      expect(pageOfUsers([], query())).toMatchObject({ users: [], page: 1, pageCount: 1 });
    });
  });
});
