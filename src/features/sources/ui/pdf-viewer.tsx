"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-parts";
import type { ViewerTarget } from "@/shared/viewer/viewer-context";
import { clampPage, showsPageNavigation } from "./page-navigation";
import { useViewerPointers } from "./use-viewer-pointers";
import { useViewerZoom } from "./use-viewer-zoom";
import { MIN_ZOOM } from "./viewer-zoom";
import { ZoomControls } from "./zoom-controls";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

const LOAD_FAILED = "Das PDF konnte nicht geladen werden. Bitte versuche es noch einmal.";

function fileUrl(sourceId: string): string {
  return `/api/sources/${sourceId}/file`;
}

// Follows the width of the column, so the page fits it at a zoom of 100 %.
function useWidth(ref: React.RefObject<HTMLDivElement | null>) {
  const [width, setWidth] = useState<number | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(Math.floor(element.clientWidth)));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

export function PdfViewer({ target }: Readonly<{ target: ViewerTarget }>) {
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [page, setPage] = useState(target.page);
  const [draft, setDraft] = useState(String(target.page));
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const { containerRef, zoom, zoomRef, zoomTo, stepBy } = useViewerZoom();
  const contentRef = useRef<HTMLDivElement>(null);
  const width = useWidth(containerRef);
  const { handlers, dragging } = useViewerPointers({
    containerRef,
    contentRef,
    zoom,
    zoomRef,
    zoomTo,
    onSwipe: (direction) => goTo(direction === "next" ? page + 1 : page - 1),
  });

  // The next page starts at its top left corner, also when the page before was moved around.
  useEffect(() => {
    containerRef.current?.scrollTo(0, 0);
  }, [page, containerRef]);

  function goTo(requested: number) {
    const next = clampPage(requested, pageCount);
    setPage(next);
    setDraft(String(next));
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col-reverse md:flex-col">
      {showsPageNavigation(pageCount) ? (
        <div className="border-line flex items-center justify-center gap-2 border-t md:border-t-0 md:border-b p-2 md:justify-start">
          <Button
            variant="outline"
            size="icon"
            aria-label="Vorherige Seite"
            className="min-h-11 min-w-11"
            disabled={page <= 1}
            onClick={() => goTo(page - 1)}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <form
            className="flex items-center gap-2 text-sm"
            onSubmit={(event) => {
              event.preventDefault();
              goTo(Number(draft));
            }}
          >
            <label className="flex items-center gap-2">
              <span className="sr-only">Seite</span>
              <input
                inputMode="numeric"
                aria-label="Seite"
                className="border-line bg-card min-h-11 w-16 rounded-lg border px-2 text-center"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
              />
            </label>
            <span aria-hidden>von {pageCount ?? "…"}</span>
            <span className="sr-only">von {pageCount ?? "unbekannt"} Seiten</span>
          </form>
          <Button
            variant="outline"
            size="icon"
            aria-label="Nächste Seite"
            className="min-h-11 min-w-11"
            disabled={pageCount === null || page >= pageCount}
            onClick={() => goTo(page + 1)}
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
      ) : null}

      <div className="relative flex min-h-0 flex-1">
        <div
          ref={containerRef}
          // `pan-y` leaves the vertical scrolling to the browser and delivers the horizontal swipe.
          className={`min-h-0 flex-1 overflow-auto p-2 ${zoomedClasses(zoom, dragging)}`}
          {...handlers}
        >
          {failed ? (
            <div className="flex flex-col items-start gap-2">
              <FormMessage>{LOAD_FAILED}</FormMessage>
              <Button
                variant="outline"
                className="min-h-11"
                onClick={() => {
                  setFailed(false);
                  setAttempt((current) => current + 1);
                }}
              >
                Erneut versuchen
              </Button>
            </div>
          ) : (
            <div ref={contentRef} className="w-fit">
              <Document
                key={attempt}
                file={fileUrl(target.sourceId)}
                loading={<Loading />}
                error={null}
                onLoadSuccess={({ numPages }) => setPageCount(numPages)}
                onLoadError={() => setFailed(true)}
              >
                {width ? (
                  <Page
                    pageNumber={page}
                    width={(width - 16) * zoom}
                    loading={<Loading />}
                    renderAnnotationLayer={false}
                  />
                ) : null}
              </Document>
            </div>
          )}
        </div>
        {pageCount !== null && !failed ? (
          // Clear of the scrollbars of the page. A phone zooms with two fingers instead.
          <div className="absolute right-6 bottom-4 hidden md:block">
            <ZoomControls
              zoom={zoom}
              onStep={(direction) => stepBy(direction)}
              onZoomChange={(next) => zoomTo(next)}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

// A zoomed page is moved in both directions, a page at 100 % only up and down and its swipe turns
// the page. The mouse drags the zoomed page, so its text cannot be selected there.
function zoomedClasses(zoom: number, dragging: boolean): string {
  if (zoom <= MIN_ZOOM) return "touch-pan-y";
  return `touch-pan-x touch-pan-y select-none ${dragging ? "cursor-grabbing" : "cursor-grab"}`;
}

function Loading() {
  return (
    <p role="status" className="text-muted-foreground flex items-center gap-2 text-sm">
      <Loader2 className="animate-spin" aria-hidden /> PDF wird geladen …
    </p>
  );
}
