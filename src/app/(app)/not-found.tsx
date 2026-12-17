import Link from "next/link";
import { ROUTES } from "@/shared/config/routes";
import { Page } from "@/shared/layout/page";
import { Button } from "@/shared/ui/button";

export default function NotFound() {
  return (
    <Page title="Nicht gefunden">
      <div className="flex max-w-md flex-col items-start gap-3">
        <p className="text-muted-foreground text-sm">
          Diese Seite gibt es nicht, oder sie gehört zu einem anderen Konto.
        </p>
        <Button variant="outline" render={<Link href={ROUTES.notebooks} />}>
          Zu den Notebooks
        </Button>
      </div>
    </Page>
  );
}
