"use client";

import { ArrowLeft, Trash2 } from "lucide-react";
import { ROUTES } from "@/shared/config/routes";
import { Button } from "@/shared/ui/button";
import { ButtonLink } from "@/shared/ui/button-link";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/shared/ui/sheet";

type NotebookWorkspaceProps = {
  name: string;
  sourceCount: number;
  // The sources panel is built on the server and shown in the column and in the mobile sheet.
  sources: React.ReactNode;
};

export function NotebookWorkspace({
  name,
  sourceCount,
  sources,
}: Readonly<NotebookWorkspaceProps>) {
  return (
    <div className="grid h-full grid-cols-1 md:grid-cols-[clamp(var(--sources-column-min),25vw,var(--sources-column-max))_minmax(0,1fr)_minmax(0,1fr)]">
      <aside
        aria-label="Quellen"
        className="border-line bg-card hidden flex-col gap-3 overflow-y-auto border-r p-4 md:flex"
      >
        <h2 className="text-lg">Quellen</h2>
        {sources}
      </aside>

      <section aria-label="Verlauf" className="flex min-h-0 flex-col">
        <div className="border-line flex items-center gap-2 border-b p-2">
          <ButtonLink
            href={ROUTES.notebooks}
            variant="ghost"
            size="icon"
            aria-label="Zurück zu den Notebooks"
          >
            <ArrowLeft aria-hidden />
          </ButtonLink>
          <h1 className="min-w-0 flex-1 truncate text-lg">{name}</h1>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Verlauf löschen"
            className="text-danger"
            disabled
          >
            <Trash2 aria-hidden />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          <p className="text-muted-foreground text-sm">
            Stelle eine Frage, sobald Quellen vorhanden sind.
          </p>
          <Sheet>
            <SheetTrigger render={<Button variant="outline" className="mt-4 md:hidden" />}>
              #Quellen ({sourceCount})
            </SheetTrigger>
            <SheetContent side="bottom" className="rounded-t-2xl">
              <SheetHeader>
                <SheetTitle>Quellen</SheetTitle>
              </SheetHeader>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">{sources}</div>
            </SheetContent>
          </Sheet>
        </div>

        <form className="border-line flex gap-2 border-t p-2" aria-label="Frage stellen">
          <textarea
            aria-label="Frage"
            rows={1}
            disabled
            placeholder="Frage zu deinen Quellen"
            className="border-input bg-card min-h-11 flex-1 resize-none rounded-lg border px-3 py-2 disabled:opacity-50"
          />
          <Button disabled>Fragen</Button>
        </form>
      </section>

      <aside
        aria-label="PDF-Viewer"
        className="border-line bg-bg text-muted-foreground hidden items-center justify-center border-l p-4 text-sm md:flex"
      >
        Wähle ein Zitat oder eine Quelle, um das PDF zu sehen.
      </aside>
    </div>
  );
}
