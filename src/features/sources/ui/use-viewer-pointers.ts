"use client";

import { useEffect, useRef, useState } from "react";
import { swipeDirection } from "./page-navigation";
import {
  distanceBetween,
  midpointOf,
  MIN_ZOOM,
  scrollForDrag,
  zoomFromPinch,
  type Point,
  type ScrollPosition,
} from "./viewer-zoom";

type PointerEventOnPage = React.PointerEvent<HTMLDivElement>;
type Drag = { pointer: Point; scroll: ScrollPosition };
type Pinch = { distance: number; zoom: number };

type ViewerPointersOptions = {
  containerRef: React.RefObject<HTMLDivElement | null>;
  zoom: number;
  zoomRef: React.RefObject<number>;
  zoomTo: (zoom: number, anchor?: Point) => void;
  onSwipe: (direction: "next" | "previous") => void;
};

function pointOf(event: PointerEventOnPage): Point {
  return { x: event.clientX, y: event.clientY };
}

// A zoomed page follows the mouse while its button is pressed.
function useMouseDrag(containerRef: ViewerPointersOptions["containerRef"], zoom: number) {
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState(false);

  function start(event: PointerEventOnPage) {
    const container = containerRef.current;
    if (event.button !== 0 || zoom <= MIN_ZOOM || !container) return;
    drag.current = {
      pointer: pointOf(event),
      scroll: { left: container.scrollLeft, top: container.scrollTop },
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function move(event: PointerEventOnPage) {
    const container = containerRef.current;
    if (!drag.current || !container) return;
    const next = scrollForDrag(drag.current.scroll, drag.current.pointer, pointOf(event));
    container.scrollLeft = next.left;
    container.scrollTop = next.top;
  }

  function end(event: PointerEventOnPage) {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  return { dragging, start, move, end };
}

// Two fingers zoom the page around their middle. One finger swipes to the next or previous page,
// as long as the page is not zoomed and no second finger touched it meanwhile.
function useTouchGestures({
  containerRef,
  zoomRef,
  zoomTo,
  onSwipe,
}: Omit<ViewerPointersOptions, "zoom">) {
  const touches = useRef(new Map<number, Point>());
  const swipeStart = useRef<Point | null>(null);
  const pinch = useRef<Pinch | null>(null);
  const frame = useRef(0);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // The fingers move many times per frame, the page is only scaled once per frame.
  function schedulePinch() {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const container = containerRef.current;
      const [first, second] = [...touches.current.values()];
      if (!pinch.current || !container || !first || !second) return;
      const bounds = container.getBoundingClientRect();
      const middle = midpointOf(first, second);
      const next = zoomFromPinch(
        pinch.current.zoom,
        pinch.current.distance,
        distanceBetween(first, second),
      );
      zoomTo(next, { x: middle.x - bounds.left, y: middle.y - bounds.top });
    });
  }

  function start(event: PointerEventOnPage) {
    touches.current.set(event.pointerId, pointOf(event));
    if (touches.current.size === 1) {
      swipeStart.current = pointOf(event);
      return;
    }
    // A second finger makes it a pinch, which is never a swipe.
    swipeStart.current = null;
    const [first, second] = [...touches.current.values()];
    if (touches.current.size === 2 && first && second) {
      pinch.current = { distance: distanceBetween(first, second), zoom: zoomRef.current };
    }
  }

  function move(event: PointerEventOnPage) {
    if (!touches.current.has(event.pointerId)) return;
    touches.current.set(event.pointerId, pointOf(event));
    if (pinch.current) schedulePinch();
  }

  function end(event: PointerEventOnPage, finished: boolean) {
    touches.current.delete(event.pointerId);
    if (touches.current.size < 2) pinch.current = null;
    const origin = swipeStart.current;
    if (touches.current.size > 0 || !origin) return;
    swipeStart.current = null;
    if (!finished || zoomRef.current > MIN_ZOOM) return;
    const direction = swipeDirection(event.clientX - origin.x, event.clientY - origin.y);
    if (direction) onSwipe(direction);
  }

  return { start, move, end };
}

// What the pointers do on the scrolling page, by the kind of pointer.
export function useViewerPointers(options: ViewerPointersOptions) {
  const mouse = useMouseDrag(options.containerRef, options.zoom);
  const touch = useTouchGestures(options);

  const handlers = {
    onPointerDown(event: PointerEventOnPage) {
      if (event.pointerType === "touch") touch.start(event);
      else if (event.pointerType === "mouse") mouse.start(event);
    },
    onPointerMove(event: PointerEventOnPage) {
      if (event.pointerType === "touch") touch.move(event);
      else mouse.move(event);
    },
    onPointerUp(event: PointerEventOnPage) {
      if (event.pointerType === "touch") touch.end(event, true);
      else mouse.end(event);
    },
    onPointerCancel(event: PointerEventOnPage) {
      if (event.pointerType === "touch") touch.end(event, false);
      else mouse.end(event);
    },
  };

  return { handlers, dragging: mouse.dragging };
}
