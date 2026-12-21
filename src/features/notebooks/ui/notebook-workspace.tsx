"use client";

import { ArrowLeft, PanelLeftClose, PanelLeftOpen, Pencil, Save } from "lucide-react";
import { useCallback, useState } from "react";
import { cn } from "@/shared/lib/utils";
import { ROUTES } from "@/shared/config/routes";
import type { DemoKind } from "../domain/notebook-order";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { ButtonLink } from "@/shared/ui/button-link";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/shared/ui/sheet";
import { ViewerProvider } from "@/shared/viewer/viewer-context";
import { useSourcesCollapsed } from "./use-sources-collapsed";

const GRID_CLASS = "grid h-full grid-cols-1 grid-rows-[minmax(0,1fr)]";
// Only the toggle slides the columns. Resizing the window must not make them lag behind.
const SLIDE_CLASS =
  "md:transition-[grid-template-columns] md:duration-(--motion-duration-layout) md:ease-(--motion-ease-layout) motion-reduce:transition-none";
// The history keeps half of the space the expanded sources column leaves, so only the viewer takes
// or gives back the room of the sources column.
const EXPANDED_COLUMNS =
  "md:grid-cols-[var(--sources-column)_calc((100%-var(--sources-column))/2)_minmax(0,1fr)]";
const COLLAPSED_COLUMNS =
  "md:grid-cols-[var(--sources-column-collapsed)_calc((100%-var(--sources-column))/2)_minmax(0,1fr)]";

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

function SourcesToggle({
  collapsed,
  onToggle,
}: Readonly<{ collapsed: boolean; onToggle: () => void }>) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={collapsed ? "Quellen ausklappen" : "Quellen einklappen"}
      aria-expanded={!collapsed}
      onClick={onToggle}
    >
      {collapsed ? <PanelLeftOpen aria-hidden /> : <PanelLeftClose aria-hidden />}
    </Button>
  );
}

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
  const { collapsed, toggle } = useSourcesCollapsed();
  const [sliding, setSliding] = useState(false);
  const toggleCollapsed = useCallback(() => {
    setSliding(true);
    toggle();
  }, [toggle]);

  return (
    <ViewerProvider onOpen={closeSheet}>
      <div
        className={cn(
          GRID_CLASS,
          collapsed ? COLLAPSED_COLUMNS : EXPANDED_COLUMNS,
          sliding && SLIDE_CLASS,
        )}
        onTransitionEnd={(event) => {
          if (event.target === event.currentTarget) setSliding(false);
        }}
      >
        <aside
          aria-label="Quellen"
          // `relative` keeps the visually hidden file input of the upload inside the scrolling column.
          className={cn(
            "border-line bg-card relative hidden overflow-x-hidden border-r md:block",
            collapsed ? "overflow-y-hidden" : "overflow-y-auto",
          )}
        >
          <div
            // The panel keeps the width of the expanded column while the aside slides, so the content
            // does not reflow. Collapsed, it is neither visible nor focusable.
            inert={collapsed}
            className={cn(
              "flex w-(--sources-column) flex-col gap-3 p-4",
              "transition-[opacity,visibility] duration-(--motion-duration-layout) ease-(--motion-ease-layout) motion-reduce:transition-none",
              collapsed && "invisible opacity-0",
            )}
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
              <SourcesToggle collapsed={false} onToggle={toggleCollapsed} />
            </div>
            {editing ? sourcesEdit : sourcesView}
          </div>
          {collapsed && (
            <div className="absolute top-0 left-0 flex w-(--sources-column-collapsed) flex-col items-center gap-2 py-4">
              <SourcesToggle collapsed onToggle={toggleCollapsed} />
              <Badge>{sourceCount}</Badge>
            </div>
          )}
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
