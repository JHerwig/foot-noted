import type { Metadata } from "next";
import { ArrowRight, Plus } from "lucide-react";
import { ROUTES } from "@/shared/config/routes";
import { Page } from "@/shared/layout/page";
import { Button } from "@/shared/ui/button";
import { ButtonLink } from "@/shared/ui/button-link";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";

export const metadata: Metadata = { title: "Notebooks" };

export default function NotebooksPage() {
  return (
    <Page
      title="Notebooks"
      actions={
        <Button disabled>
          <Plus aria-hidden /> Notebook anlegen
        </Button>
      }
    >
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),22.5rem))] gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Beispiel-Notebook</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-2">
            <p className="text-muted-foreground text-sm">0 Quellen · 0 Fragen</p>
            <ButtonLink
              href={ROUTES.notebook("beispiel")}
              variant="outline"
              size="icon"
              aria-label="Beispiel-Notebook öffnen"
            >
              <ArrowRight aria-hidden />
            </ButtonLink>
          </CardContent>
        </Card>
      </div>
    </Page>
  );
}
