import { Page } from "@/shared/layout/page";

export default function AboutLoading() {
  return (
    <Page title="Über foot-noted">
      <p role="status" className="text-muted-foreground text-sm">
        Angaben werden geladen …
      </p>
    </Page>
  );
}
