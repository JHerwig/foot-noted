"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import {
  clampZoom,
  MIN_ZOOM,
  scrollAfterZoom,
  stepZoom,
  type Point,
  type ScrollPosition,
} from "./viewer-zoom";

// The zoom of the page inside a scrolling container. Every way to zoom goes through `zoomTo`, so the
// slider, the buttons and the gestures always show the same value and keep their anchor in place.
export function useViewerZoom() {
  const containerRef = useRef<HTMLDivElement>(null);
  // Event handlers read the current zoom here, a state value would be stale in them.
  const zoomRef = useRef(MIN_ZOOM);
  const pendingScroll = useRef<ScrollPosition | null>(null);
  const [zoom, setZoom] = useState(MIN_ZOOM);

  // Without an anchor the zoom keeps the middle of the visible part in place.
  const zoomTo = useCallback((requested: number, anchor?: Point) => {
    const next = clampZoom(requested);
    const previous = zoomRef.current;
    if (next === previous) return;
    const container = containerRef.current;
    if (container) {
      const at = anchor ?? { x: container.clientWidth / 2, y: container.clientHeight / 2 };
      const scroll = { left: container.scrollLeft, top: container.scrollTop };
      pendingScroll.current = scrollAfterZoom(scroll, at, previous, next);
    }
    zoomRef.current = next;
    setZoom(next);
  }, []);

  const stepBy = useCallback(
    (direction: 1 | -1, anchor?: Point) => zoomTo(stepZoom(zoomRef.current, direction), anchor),
    [zoomTo],
  );

  // The page has its new size once it is rendered, only then the scroll position can follow.
  useLayoutEffect(() => {
    const container = containerRef.current;
    const pending = pendingScroll.current;
    if (!container || !pending) return;
    pendingScroll.current = null;
    container.scrollLeft = pending.left;
    container.scrollTop = pending.top;
  }, [zoom]);

  return { containerRef, zoom, zoomRef, zoomTo, stepBy };
}
