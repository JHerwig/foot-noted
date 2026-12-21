import type { Metadata } from "next";
import { listUsers, UsersList } from "@/features/admin";
import { Page } from "@/shared/layout/page";
import { LoadError } from "@/shared/ui/load-error";
import { protectAdminArea } from "../../_lib/session";
import { getUserDirectory } from "../../_lib/users";
import { deleteUserAction, setApprovalAction, setProtectionAction } from "./actions";

export const metadata: Metadata = { title: "User" };

export default async function UsersPage() {
  const admin = await protectAdminArea();
  const result = await listUsers(admin, getUserDirectory());

  return (
    <Page title="User">
      {result.status === "ok" ? (
        <UsersList
          users={result.users}
          setApproval={setApprovalAction}
          setProtection={setProtectionAction}
          remove={deleteUserAction}
        />
      ) : (
        <LoadError>Die User konnten nicht geladen werden.</LoadError>
      )}
    </Page>
  );
}
