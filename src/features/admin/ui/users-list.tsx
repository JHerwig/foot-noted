import { Lock, LockOpen, Share2, X } from "lucide-react";
import { ConfirmDeleteDialog, type ConfirmDeleteState } from "@/shared/ui/confirm-delete-dialog";
import type { ListNotebooksResult } from "../application/manage-notebooks";
import type { UserOverview } from "../application/manage-users";
import { formatBytes } from "./format-bytes";
import { UserActionButton } from "./user-action-button";
import { UserNotebooks } from "./user-notebooks";

type UsersListProps = {
  users: UserOverview[];
  // All bound on the server to the signed-in admin; the client only names the user to change.
  setApproval: (userId: string, approved: boolean) => Promise<void>;
  setProtection: (userId: string, isProtected: boolean) => Promise<void>;
  remove: (userId: string) => Promise<ConfirmDeleteState>;
  // Lets the notebooks of an ordinary user be opened and deleted. Without it the cards stay closed.
  notebooks?: {
    load: (userId: string) => Promise<ListNotebooksResult>;
    remove: (notebookId: string) => Promise<ConfirmDeleteState>;
  };
};

const NEVER = "noch nie";

const GRANT_APPROVAL =
  "Freigabe erteilen: Der User darf alle Zugänge nutzen, die auf „nur per User-Freigabe“ stehen.";
const WITHDRAW_APPROVAL =
  "Freigabe entziehen: Der User verliert sofort alle Zugänge, die auf „nur per User-Freigabe“ stehen.";
const SET_PROTECTION =
  "Schützen: Der User kann Passwort und E-Mail-Adresse nicht mehr ändern und nicht gelöscht werden.";
const LIFT_PROTECTION =
  "Schutz aufheben: Der User kann Passwort und E-Mail-Adresse wieder ändern und gelöscht werden.";
const DELETE_USER =
  "User löschen: Entfernt das Konto mit allen Notebooks, Quellen und Dateien. Du bestätigst vorher.";

function lastLogin(user: UserOverview): string {
  return user.lastSignInAt ? user.lastSignInAt.toLocaleDateString("de-DE") : NEVER;
}

// A list of cards instead of a table, so that it holds up from 360 px width on.
export function UsersList({
  users,
  setApproval,
  setProtection,
  remove,
  notebooks,
}: Readonly<UsersListProps>) {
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
            <UserActionButton
              action={setApproval.bind(null, user.id, !user.operatorKeyApproved)}
              label={
                user.operatorKeyApproved
                  ? `Freigabe für ${user.username} entziehen`
                  : `Freigabe für ${user.username} erteilen`
              }
              description={user.operatorKeyApproved ? WITHDRAW_APPROVAL : GRANT_APPROVAL}
            >
              {user.operatorKeyApproved ? <X aria-hidden /> : <Share2 aria-hidden />}
            </UserActionButton>
            <UserActionButton
              action={setProtection.bind(null, user.id, !user.isProtected)}
              label={
                user.isProtected
                  ? `Schutz für ${user.username} aufheben`
                  : `${user.username} schützen`
              }
              description={user.isProtected ? LIFT_PROTECTION : SET_PROTECTION}
            >
              {user.isProtected ? <Lock aria-hidden /> : <LockOpen aria-hidden />}
            </UserActionButton>
            {user.role === "admin" || user.isProtected ? null : (
              <ConfirmDeleteDialog
                triggerLabel={`${user.username} löschen`}
                title={`${user.username} löschen?`}
                description="Das Konto, alle Notebooks, Quellen und Verläufe dieses Users werden gelöscht. Der Registrierungsplatz wird frei."
                triggerTooltip={DELETE_USER}
                confirmLabel="User löschen"
                action={remove.bind(null, user.id)}
              />
            )}
          </div>
          {notebooks && user.role === "user" ? (
            <UserNotebooks
              userId={user.id}
              username={user.username}
              load={notebooks.load}
              remove={notebooks.remove}
            />
          ) : null}
        </li>
      ))}
    </ul>
  );
}
