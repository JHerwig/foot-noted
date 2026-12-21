import { Lock, LockOpen, Share2, X } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { ConfirmDeleteDialog, type ConfirmDeleteState } from "@/shared/ui/confirm-delete-dialog";
import type { UserOverview } from "../application/manage-users";
import { formatBytes } from "./format-bytes";

type UsersListProps = {
  users: UserOverview[];
  // All bound on the server to the signed-in admin; the client only names the user to change.
  setApproval: (userId: string, approved: boolean) => Promise<void>;
  setProtection: (userId: string, isProtected: boolean) => Promise<void>;
  remove: (userId: string) => Promise<ConfirmDeleteState>;
};

const NEVER = "noch nie";

function lastLogin(user: UserOverview): string {
  return user.lastSignInAt ? user.lastSignInAt.toLocaleDateString("de-DE") : NEVER;
}

// A list of cards instead of a table, so that it holds up from 360 px width on.
export function UsersList({ users, setApproval, setProtection, remove }: Readonly<UsersListProps>) {
  return (
    <ul aria-label="User" className="flex flex-col gap-3">
      {users.map((user) => (
        <li
          key={user.id}
          className="border-line bg-card flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
        >
          <div className="flex min-w-0 flex-col gap-1">
            <span className="flex items-center gap-2 font-medium break-words">
              {user.username}
              {user.role === "admin" ? (
                <span className="text-muted-foreground text-xs">Admin</span>
              ) : null}
              {user.isProtected ? (
                <Lock className="size-4" aria-label="geschützt" role="img" />
              ) : null}
              {user.operatorKeyApproved ? (
                <Share2 className="size-4" aria-label="freigegeben" role="img" />
              ) : null}
            </span>
            <span className="text-muted-foreground text-xs">
              {user.notebookCount} {user.notebookCount === 1 ? "Notebook" : "Notebooks"} ·{" "}
              {formatBytes(user.storageBytes)} · letzter Login {lastLogin(user)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <form action={setApproval.bind(null, user.id, !user.operatorKeyApproved)}>
              <Button
                type="submit"
                variant="outline"
                size="icon"
                className="min-h-11 min-w-11"
                aria-label={
                  user.operatorKeyApproved
                    ? `Freigabe für ${user.username} entziehen`
                    : `Freigabe für ${user.username} erteilen`
                }
              >
                {user.operatorKeyApproved ? <X aria-hidden /> : <Share2 aria-hidden />}
              </Button>
            </form>
            <form action={setProtection.bind(null, user.id, !user.isProtected)}>
              <Button
                type="submit"
                variant="outline"
                size="icon"
                className="min-h-11 min-w-11"
                aria-label={
                  user.isProtected
                    ? `Schutz für ${user.username} aufheben`
                    : `${user.username} schützen`
                }
              >
                {user.isProtected ? <Lock aria-hidden /> : <LockOpen aria-hidden />}
              </Button>
            </form>
            {user.role === "admin" || user.isProtected ? null : (
              <ConfirmDeleteDialog
                triggerLabel={`${user.username} löschen`}
                title={`${user.username} löschen?`}
                description="Das Konto, alle Notebooks, Quellen und Verläufe dieses Users werden gelöscht. Der Registrierungsplatz wird frei."
                confirmLabel="User löschen"
                action={remove.bind(null, user.id)}
              />
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
