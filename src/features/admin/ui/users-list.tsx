"use client";

import { Button } from "@/shared/ui/button";
import { ListPagination } from "./list-pagination";
import type { NotebookSortControl } from "./user-notebooks";
import { UserCard, type UsersListActions } from "./user-card";
import { UserListControls } from "./user-list-controls";
import { hasActiveFilter, pageOfUsers } from "./user-list-query";
import type { UserOverview } from "../application/manage-users";
import { useUserListQuery } from "./use-user-list-query";

type UsersListProps = UsersListActions & { users: UserOverview[] };

function countText(matching: number, total: number): string {
  if (matching === total) return `${total} User`;
  return `${matching} von ${total} ${total === 1 ? "User" : "Usern"}`;
}

// A list of cards instead of a table, so that it holds up from 360 px width on. Sorting, filtering
// and paging run here: an installation has at most a handful of accounts (ADR 0003).
export function UsersList({ users, ...actions }: Readonly<UsersListProps>) {
  const { query, update } = useUserListQuery();
  const result = pageOfUsers(users, query);
  const notebookSort: NotebookSortControl = {
    key: query.nbSort,
    dir: query.nbDir,
    onChange: (nbSort, nbDir) => update({ nbSort, nbDir, page: result.page }),
  };

  return (
    <div className="flex flex-col gap-3">
      <UserListControls query={query} onChange={update} />
      {result.matching === 0 ? (
        <div className="text-muted-foreground flex flex-col items-start gap-3 text-sm">
          <p>
            {users.length === 0 ? "Es gibt noch keine User." : "Kein User passt zu den Filtern."}
          </p>
          {users.length > 0 && hasActiveFilter(query) ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => update({ q: "", approved: "all", protected: "all" })}
            >
              Filter zurücksetzen
            </Button>
          ) : null}
        </div>
      ) : (
        <ul aria-label="User" className="flex flex-col gap-3">
          {result.users.map((user) => (
            <UserCard key={user.id} user={user} notebookSort={notebookSort} {...actions} />
          ))}
        </ul>
      )}
      <p className="text-muted-foreground text-sm" aria-live="polite">
        {countText(result.matching, result.total)}
      </p>
      <ListPagination
        page={result.page}
        pageCount={result.pageCount}
        onPage={(page) => update({ page })}
      />
    </div>
  );
}
