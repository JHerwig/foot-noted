"use client";

import { useRef, useState } from "react";
import { swipeDirection } from "./page-navigation";
import { MIN_ZOOM, scrollForDrag, type Point, type ScrollPosition } from "./viewer-zoom";

type Drag = { pointer: Point; scroll: ScrollPosition };

type ViewerPointersOptions = {
  containerRef: React.RefObject<HTMLDivElement | null>;
  zoom: number;
  onSwipe: (direction: "next" | "previous") => void;
};

// What the pointer does on the scrolling page: a mouse drags a zoomed page, a finger swipes to the
// next or previous page while the page is not zoomed.
export function useViewerPointers({ containerRef, zoom, onSwipe }: ViewerPointersOptions) {
  const drag = useRef<Drag | null>(null);
  const swipeStart = useRef<Point | null>(null);
  const [dragging, setDragging] = useState(false);

  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  const handlers = {
    onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
      const container = containerRef.current;
      if (event.pointerType === "mouse") {
        if (event.button !== 0 || zoom <= MIN_ZOOM || !container) return;
        drag.current = {
          pointer: { x: event.clientX, y: event.clientY },
          scroll: { left: container.scrollLeft, top: container.scrollTop },
        };
        event.currentTarget.setPointerCapture(event.pointerId);
        setDragging(true);
        return;
      }
      swipeStart.current =
        event.pointerType === "touch" ? { x: event.clientX, y: event.clientY } : null;
    },
    onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
      const container = containerRef.current;
      if (!drag.current || !container) return;
      const next = scrollForDrag(drag.current.scroll, drag.current.pointer, {
        x: event.clientX,
        y: event.clientY,
      });
      container.scrollLeft = next.left;
      container.scrollTop = next.top;
    },
    onPointerCancel(event: React.PointerEvent<HTMLDivElement>) {
      swipeStart.current = null;
      endDrag(event);
    },
    onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
      endDrag(event);
      const start = swipeStart.current;
      swipeStart.current = null;
      if (!start || zoom > MIN_ZOOM) return;
      const direction = swipeDirection(event.clientX - start.x, event.clientY - start.y);
      if (direction) onSwipe(direction);
    },
  };

  return { handlers, dragging };
}
