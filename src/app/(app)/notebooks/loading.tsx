import { Page } from "@/shared/layout/page";

export default function NotebooksLoading() {
  return (
    <Page title="Notebooks">
      <p role="status" className="text-muted-foreground text-sm">
        Notebooks werden geladen …
      </p>
    </Page>
  );
}
