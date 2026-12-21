"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { parseUserListQuery, serializeUserListQuery, type UserListQuery } from "./user-list-query";

// The state of the list lives in React and is mirrored into the URL, so it survives a reload and
// can be shared. history.replaceState keeps every click out of the browser history.
export function useUserListQuery() {
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(() =>
    parseUserListQuery(new URLSearchParams(searchParams.toString())),
  );

  // Every change starts on the first page, unless it names a page itself.
  function update(patch: Partial<UserListQuery>) {
    const next = { page: 1, ...patch };
    const merged = { ...query, ...next };
    setQuery(merged);
    const text = serializeUserListQuery(merged);
    window.history.replaceState(null, "", text ? `?${text}` : window.location.pathname);
  }

  return { query, update };
}
