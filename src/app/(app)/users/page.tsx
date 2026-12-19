import type { Metadata } from "next";
import { protectAdminArea } from "../../_lib/session";
import { Page } from "@/shared/layout/page";

export const metadata: Metadata = { title: "User" };

export default async function UsersPage() {
  await protectAdminArea();

  return (
    <Page title="User">
      <p className="text-muted-foreground">
        Die Userverwaltung folgt in einem späteren Meilenstein.
      </p>
    </Page>
  );
}
