"use client";

import dynamic from "next/dynamic";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { useViewer } from "@/shared/viewer/viewer-context";

// pdf.js needs the browser, so the viewer is never rendered on the server.
const PdfViewer = dynamic(() => import("./pdf-viewer").then((module) => module.PdfViewer), {
  ssr: false,
  loading: () => (
    <p role="status" className="text-muted-foreground p-4 text-sm">
      Viewer wird geladen …
    </p>
  ),
});

const EMPTY_HINT = "Wähle ein Zitat oder eine Quelle, um das PDF zu sehen.";

// The third column on the desktop, the whole screen on a phone while a PDF is open. On a phone the
// bars sit below the page, where the thumb is, so the title and the way back come last.
export function ViewerPane() {
  const { target, close } = useViewer();

  return (
    <aside
      aria-label="PDF-Viewer"
      className={`border-line bg-bg flex-col-reverse border-l md:flex md:flex-col ${
        target ? "fixed inset-0 z-40 flex md:static md:z-auto" : "hidden"
      }`}
    >
      {target ? (
        <>
          <div className="border-line flex items-center gap-2 border-t md:border-t-0 md:border-b p-2">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Zurück zum Verlauf"
              className="min-h-11 min-w-11 md:hidden"
              onClick={close}
            >
              <ArrowLeft aria-hidden />
            </Button>
            <h2 className="min-w-0 flex-1 truncate text-sm font-medium">{target.name}</h2>
          </div>
          <PdfViewer key={`${target.sourceId}:${target.requestId}`} target={target} />
        </>
      ) : (
        <p className="text-muted-foreground m-auto p-4 text-sm">{EMPTY_HINT}</p>
      )}
    </aside>
  );
}
