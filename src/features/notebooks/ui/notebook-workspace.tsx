"use client";

import { useCallback, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { ROUTES } from "@/shared/config/routes";
import { Button } from "@/shared/ui/button";
import { ButtonLink } from "@/shared/ui/button-link";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/shared/ui/sheet";
import { ViewerProvider } from "@/shared/viewer/viewer-context";

type NotebookWorkspaceProps = {
  name: string;
  sourceCount: number;
  // The sources panel is built on the server and shown in the column and in the mobile sheet.
  sources: React.ReactNode;
  // The history and the question form, built on the server.
  chat: React.ReactNode;
  // The PDF viewer, built from the sources feature.
  viewer: React.ReactNode;
};

export function NotebookWorkspace({
  name,
  sourceCount,
  sources,
  chat,
  viewer,
}: Readonly<NotebookWorkspaceProps>) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const closeSheet = useCallback(() => setSheetOpen(false), []);

  return (
    <ViewerProvider onOpen={closeSheet}>
      <div className="grid h-full grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)_minmax(0,1fr)]">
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
          </div>

          <div className="border-line flex border-b p-2 md:hidden">
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger render={<Button variant="outline" className="w-full" />}>
                #Quellen ({sourceCount})
              </SheetTrigger>
              <SheetContent side="bottom" className="rounded-t-2xl">
                <SheetHeader>
                  <SheetTitle>Quellen</SheetTitle>
                </SheetHeader>
                <div className="px-4 pb-4">{sources}</div>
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
