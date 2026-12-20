"use client";

import { ArrowLeft, Pencil, Save } from "lucide-react";
import { useCallback, useState } from "react";
import { ROUTES } from "@/shared/config/routes";
import type { DemoKind } from "../domain/notebook-order";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { ButtonLink } from "@/shared/ui/button-link";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/shared/ui/sheet";
import { ViewerProvider } from "@/shared/viewer/viewer-context";

const SHARED_DEMO_HINT = "Demo-Notebook: Alle Admins bearbeiten es, User können es kopieren.";

type NotebookWorkspaceProps = {
  name: string;
  sourceCount: number;
  // Set for a demo notebook. Only the shared one tells admins that others edit and copy it.
  demoKind?: DemoKind;
  // The sources panel is built on the server in both modes. The column shows the one of the chosen
  // mode, the mobile sheet always the edit one.
  sourcesEdit: React.ReactNode;
  sourcesView: React.ReactNode;
  // The history and the question form, built on the server.
  chat: React.ReactNode;
  // The PDF viewer, built from the sources feature.
  viewer: React.ReactNode;
};

export function NotebookWorkspace({
  name,
  sourceCount,
  demoKind,
  sourcesEdit,
  sourcesView,
  chat,
  viewer,
}: Readonly<NotebookWorkspaceProps>) {
  // Only the first load decides the mode, later uploads or deletions do not switch it.
  const [editing, setEditing] = useState(sourceCount === 0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const closeSheet = useCallback(() => setSheetOpen(false), []);

  return (
    <ViewerProvider onOpen={closeSheet}>
      <div className="grid h-full grid-cols-1 grid-rows-[minmax(0,1fr)] md:grid-cols-[clamp(var(--sources-column-min),25vw,var(--sources-column-max))_minmax(0,1fr)_minmax(0,1fr)]">
        <aside
          aria-label="Quellen"
          // `relative` keeps the visually hidden file input of the upload inside the scrolling column.
          className="border-line bg-card relative hidden flex-col gap-3 overflow-y-auto border-r p-4 md:flex"
        >
          <div className="flex items-center gap-2">
            <h2 className="text-lg">Quellen</h2>
            <Badge>{sourceCount}</Badge>
            <Button
              variant="ghost"
              size="icon"
              className="ml-auto"
              aria-label={editing ? "Bearbeiten beenden" : "Quellen bearbeiten"}
              onClick={() => setEditing((current) => !current)}
            >
              {editing ? <Save aria-hidden /> : <Pencil aria-hidden />}
            </Button>
          </div>
          {editing ? sourcesEdit : sourcesView}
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
            {demoKind && <Badge>Demo</Badge>}
          </div>
          {demoKind === "shared" && (
            <p role="note" className="border-line text-muted-foreground border-b px-4 py-2 text-sm">
              {SHARED_DEMO_HINT}
            </p>
          )}

          <div className="border-line flex border-b p-2 md:hidden">
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger render={<Button variant="outline" className="w-full" />}>
                #Quellen <Badge>{sourceCount}</Badge>
                <Pencil aria-hidden className="ml-auto" />
              </SheetTrigger>
              <SheetContent side="bottom" className="rounded-t-2xl">
                <SheetHeader>
                  <SheetTitle>Quellen</SheetTitle>
                </SheetHeader>
                <div className="relative min-h-0 flex-1 overflow-y-auto px-4 pb-4">
                  {sourcesEdit}
                </div>
              </SheetContent>
            </Sheet>
          </div>

          {chat}
        </section>

        {viewer}
      </div>
    </ViewerProvider>
  );
}
