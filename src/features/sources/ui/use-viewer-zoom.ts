"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  accumulateWheel,
  clampZoom,
  MIN_ZOOM,
  scrollAfterZoom,
  stepZoom,
  type Point,
  type ScrollPosition,
} from "./viewer-zoom";

// The page reaches its new size a moment after the zoom, this many frames the scroll waits for it.
const SCROLL_RETRY_FRAMES = 20;
const SCROLL_TOLERANCE_PX = 1;

// The zoom of the page inside a scrolling container. Every way to zoom goes through `zoomTo`, so the
// slider, the buttons and the gestures always show the same value and keep their anchor in place.
export function useViewerZoom() {
  const containerRef = useRef<HTMLDivElement>(null);
  // Event handlers read the current zoom here, a state value would be stale in them.
  const zoomRef = useRef(MIN_ZOOM);
  const pendingScroll = useRef<ScrollPosition | null>(null);
  const wheelRest = useRef(0);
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

  // Ctrl and the wheel zoom around the pointer, the wheel alone scrolls the page. Browsers report a
  // pinch on a trackpad as Ctrl and wheel, so it zooms as well. React registers wheel listeners as
  // passive, which cannot keep the browser from scrolling, so this one is added by hand.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey || event.deltaY === 0) return;
      event.preventDefault();
      const { steps, rest } = accumulateWheel(wheelRest.current, event.deltaY, event.deltaMode);
      wheelRest.current = rest;
      if (steps === 0) return;
      const bounds = container.getBoundingClientRect();
      const anchor = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
      let next = zoomRef.current;
      for (let step = 0; step < Math.abs(steps); step += 1) {
        next = stepZoom(next, steps > 0 ? 1 : -1);
      }
      zoomTo(next, anchor);
    };
    container.addEventListener("wheel", onWheel, { passive: false });
    return () => container.removeEventListener("wheel", onWheel);
  }, [zoomTo]);

  // The browser keeps the scroll position inside the size the page has right now, so it can only
  // follow once the page has grown. Until then it is tried again on the next frames.
  useLayoutEffect(() => {
    const container = containerRef.current;
    const pending = pendingScroll.current;
    if (!container || !pending) return;
    const apply = () => {
      container.scrollLeft = pending.left;
      container.scrollTop = pending.top;
      return (
        Math.abs(container.scrollLeft - pending.left) < SCROLL_TOLERANCE_PX &&
        Math.abs(container.scrollTop - pending.top) < SCROLL_TOLERANCE_PX
      );
    };
    if (apply()) {
      pendingScroll.current = null;
      return;
    }
    let frames = 0;
    let handle = 0;
    let placed = { left: container.scrollLeft, top: container.scrollTop };
    const retry = () => {
      frames += 1;
      // Somebody else moved the page meanwhile, e.g. by dragging it. That wins.
      const moved =
        Math.abs(container.scrollLeft - placed.left) >= SCROLL_TOLERANCE_PX ||
        Math.abs(container.scrollTop - placed.top) >= SCROLL_TOLERANCE_PX;
      if (moved || apply() || frames >= SCROLL_RETRY_FRAMES) {
        pendingScroll.current = null;
        return;
      }
      placed = { left: container.scrollLeft, top: container.scrollTop };
      handle = requestAnimationFrame(retry);
    };
    handle = requestAnimationFrame(retry);
    return () => cancelAnimationFrame(handle);
  }, [zoom]);

  return { containerRef, zoom, zoomRef, zoomTo, stepBy };
}
