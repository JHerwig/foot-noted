"use client";

import { ArrowLeft, Pencil, Save, Trash2 } from "lucide-react";
import { useState } from "react";
import { ROUTES } from "@/shared/config/routes";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { ButtonLink } from "@/shared/ui/button-link";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/shared/ui/sheet";

type NotebookWorkspaceProps = {
  name: string;
  sourceCount: number;
  // The sources panel is built on the server in both modes. The column shows the one of the chosen
  // mode, the mobile sheet always the edit one.
  sourcesEdit: React.ReactNode;
  sourcesView: React.ReactNode;
  // The history and the question form, built on the server.
  chat: React.ReactNode;
};

export function NotebookWorkspace({
  name,
  sourceCount,
  sourcesEdit,
  sourcesView,
  chat,
}: Readonly<NotebookWorkspaceProps>) {
  // Only the first load decides the mode, later uploads or deletions do not switch it.
  const [editing, setEditing] = useState(sourceCount === 0);

  return (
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

        <div className="border-line flex border-b p-2 md:hidden">
          <Sheet>
            <SheetTrigger render={<Button variant="outline" className="w-full" />}>
              #Quellen <Badge>{sourceCount}</Badge>
              <Pencil aria-hidden className="ml-auto" />
            </SheetTrigger>
            <SheetContent side="bottom" className="rounded-t-2xl">
              <SheetHeader>
                <SheetTitle>Quellen</SheetTitle>
              </SheetHeader>
              <div className="relative min-h-0 flex-1 overflow-y-auto px-4 pb-4">{sourcesEdit}</div>
            </SheetContent>
          </Sheet>
        </div>

        {chat}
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
