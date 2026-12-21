import { z } from "zod";
import type { UserOverview } from "../application/manage-users";

export const USERS_PER_PAGE = 10;
const MAX_FILTER_LENGTH = 64;

export const USER_SORT_KEYS = ["username", "notebooks", "storage", "lastLogin"] as const;
export const NOTEBOOK_SORT_KEYS = ["sources", "storage", "lastQuestion"] as const;
const DIRECTIONS = ["asc", "desc"] as const;
export const TRI_STATES = ["all", "yes", "no"] as const;

export type UserSortKey = (typeof USER_SORT_KEYS)[number];
export type NotebookSortKey = (typeof NOTEBOOK_SORT_KEYS)[number];
export type SortDirection = (typeof DIRECTIONS)[number];
export type TriState = (typeof TRI_STATES)[number];

// Everything the page remembers about the list. Values from the URL are untrusted, so each field
// falls back to its default instead of failing the whole parse.
const querySchema = z.object({
  q: z.string().trim().max(MAX_FILTER_LENGTH).catch(""),
  approved: z.enum(TRI_STATES).catch("all"),
  protected: z.enum(TRI_STATES).catch("all"),
  sort: z.enum(USER_SORT_KEYS).catch("username"),
  dir: z.enum(DIRECTIONS).catch("asc"),
  page: z.coerce.number().int().min(1).catch(1),
  nbSort: z.enum(NOTEBOOK_SORT_KEYS).catch("lastQuestion"),
  nbDir: z.enum(DIRECTIONS).catch("desc"),
});

export type UserListQuery = z.infer<typeof querySchema>;

export const DEFAULT_QUERY: UserListQuery = querySchema.parse({});

export function parseUserListQuery(params: URLSearchParams): UserListQuery {
  return querySchema.parse(Object.fromEntries(params));
}

// Only values that differ from the default end up in the URL, so the plain page keeps a plain URL.
export function serializeUserListQuery(query: UserListQuery): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(DEFAULT_QUERY) as (keyof UserListQuery)[]) {
    if (query[key] !== DEFAULT_QUERY[key]) params.set(key, String(query[key]));
  }
  return params.toString();
}

export function hasActiveFilter(query: UserListQuery): boolean {
  return query.q.trim() !== "" || query.approved !== "all" || query.protected !== "all";
}

// Clicking the active column flips its direction, any other column starts ascending.
export function toggleSort<K extends string>(
  current: { key: K; dir: SortDirection },
  clicked: K,
): { key: K; dir: SortDirection } {
  if (current.key !== clicked) return { key: clicked, dir: "asc" };
  return { key: clicked, dir: current.dir === "asc" ? "desc" : "asc" };
}

function matchesTriState(value: boolean, filter: TriState): boolean {
  return filter === "all" || value === (filter === "yes");
}

function matches(user: UserOverview, query: UserListQuery): boolean {
  return (
    user.username.toLowerCase().includes(query.q.trim().toLowerCase()) &&
    matchesTriState(user.operatorKeyApproved, query.approved) &&
    matchesTriState(user.isProtected, query.protected)
  );
}

// A missing value (never signed in, no question yet) sorts last in both directions.
export function compareNullable(a: number | null, b: number | null, dir: SortDirection): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  return dir === "asc" ? a - b : b - a;
}

function compareUsers(a: UserOverview, b: UserOverview, query: UserListQuery): number {
  const byName = a.username.localeCompare(b.username, "de");
  switch (query.sort) {
    case "username":
      return query.dir === "asc" ? byName : -byName;
    case "notebooks":
      return compareNullable(a.notebookCount, b.notebookCount, query.dir) || byName;
    case "storage":
      return compareNullable(a.storageBytes, b.storageBytes, query.dir) || byName;
    case "lastLogin":
      return (
        compareNullable(
          a.lastSignInAt?.getTime() ?? null,
          b.lastSignInAt?.getTime() ?? null,
          query.dir,
        ) || byName
      );
  }
}

export type UserPage = {
  users: UserOverview[];
  // All users and the users that pass the filter. Notebook rows never count.
  total: number;
  matching: number;
  page: number;
  pageCount: number;
};

export function pageOfUsers(all: UserOverview[], query: UserListQuery): UserPage {
  const matching = all.filter((user) => matches(user, query));
  const sorted = matching.toSorted((a, b) => compareUsers(a, b, query));
  const pageCount = Math.max(1, Math.ceil(sorted.length / USERS_PER_PAGE));
  const page = Math.min(query.page, pageCount);
  const start = (page - 1) * USERS_PER_PAGE;
  return {
    users: sorted.slice(start, start + USERS_PER_PAGE),
    total: all.length,
    matching: matching.length,
    page,
    pageCount,
  };
}
