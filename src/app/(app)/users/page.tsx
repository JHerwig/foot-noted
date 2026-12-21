import type { Metadata } from "next";
import { createSupabaseTokenPool, poolResetsAt } from "@/features/chat";
import { listUsers, TokenPoolCard, UsersList } from "@/features/admin";
import { Page } from "@/shared/layout/page";
import { LoadError } from "@/shared/ui/load-error";
import { protectAdminArea } from "../../_lib/session";
import { getAdminClient } from "../../_lib/supabase-admin";
import { getUserDirectory } from "../../_lib/users";
import {
  deleteUserAction,
  deleteUserNotebookAction,
  loadUserNotebooksAction,
  savePoolAction,
  setApprovalAction,
  setProtectionAction,
} from "./actions";

const SECONDS_PER_HOUR = 3600;

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage() {
  const admin = await protectAdminArea();
  const result = await listUsers(admin, getUserDirectory());
  const pool = await createSupabaseTokenPool(getAdminClient())
    .status()
    .catch(() => null);

  return (
    <Page title="Users">
      <div className="flex flex-col gap-6">
        {result.status === "ok" ? (
          <UsersList
            users={result.users}
            setApproval={setApprovalAction}
            setProtection={setProtectionAction}
            remove={deleteUserAction}
            notebooks={{ load: loadUserNotebooksAction, remove: deleteUserNotebookAction }}
          />
        ) : (
          <LoadError>Die User konnten nicht geladen werden.</LoadError>
        )}
        {pool ? (
          <TokenPoolCard
            usedTokens={pool.usedTokens}
            tokenLimit={pool.tokenLimit}
            windowHours={Math.round(pool.windowSeconds / SECONDS_PER_HOUR)}
            resetText={`Das Kontingent ist wieder frei am ${poolResetsAt(pool).toLocaleString("de-DE", { timeZone: "Europe/Berlin" })}.`}
            save={savePoolAction}
          />
        ) : (
          <LoadError>Das Token-Kontingent konnte nicht geladen werden.</LoadError>
        )}
      </div>
    </Page>
  );
}
