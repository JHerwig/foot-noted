import type { Metadata } from "next";
import { Page } from "@/shared/layout/page";

export const metadata: Metadata = { title: "User" };

export default function UsersPage() {
  return (
    <Page title="User">
      <p className="text-muted-foreground">
        Die Userverwaltung folgt in einem späteren Meilenstein.
      </p>
    </Page>
  );
}
