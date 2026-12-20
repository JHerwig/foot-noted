"use client";

import { useEffect, useRef, useState } from "react";
import { swipeDirection } from "./page-navigation";
import {
  distanceBetween,
  isPinch,
  midpointOf,
  MIN_ZOOM,
  scrollForDrag,
  zoomFromPinch,
  type Point,
  type ScrollPosition,
} from "./viewer-zoom";

type PointerEventOnPage = React.PointerEvent<HTMLDivElement>;
type Drag = { pointer: Point; scroll: ScrollPosition };
// What a pinch needs for its preview. The origin is the middle of the fingers inside the page, the
// anchor the same spot inside the scrolling container.
type Pinch = {
  distance: number;
  zoom: number;
  origin: Point;
  anchor: Point;
  target: number;
  // The middle of the fingers when they touched down, to tell a slide from a pinch.
  middle: Point;
  recognized: boolean;
};

// The page is drawn at its new size a moment after the zoom. The preview waits for that, at most
// this long, otherwise it would jump back to the old size for a frame.
const PREVIEW_SETTLE_MS = 400;

type ViewerPointersOptions = {
  containerRef: React.RefObject<HTMLDivElement | null>;
  // The page inside the container. A pinch scales it as a preview.
  contentRef: React.RefObject<HTMLDivElement | null>;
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

// Two fingers either zoom the page around their middle or slide sideways to the next or previous
// page, depending on whether their distance changes. While a pinch is on, only a CSS preview scales,
// which is smooth, the page is drawn at the chosen zoom once the fingers are lifted. One finger swipes
// as well while the page is not zoomed, a zoomed page is moved by one finger instead.
function useTouchGestures({
  containerRef,
  contentRef,
  zoomRef,
  zoomTo,
  onSwipe,
}: Omit<ViewerPointersOptions, "zoom">) {
  const touches = useRef(new Map<number, Point>());
  const swipeStart = useRef<Point | null>(null);
  const pinch = useRef<Pinch | null>(null);
  const frame = useRef(0);
  const settle = useRef<(() => void) | null>(null);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      settle.current?.();
    },
    [],
  );

  function previewScale(state: Pinch) {
    const content = contentRef.current;
    if (!content) return;
    content.style.transformOrigin = `${state.origin.x}px ${state.origin.y}px`;
    content.style.transform = `scale(${state.target / state.zoom})`;
  }

  function currentDistance(): number | null {
    const [first, second] = [...touches.current.values()];
    return first && second ? distanceBetween(first, second) : null;
  }

  function currentTarget(state: Pinch): number {
    const distance = currentDistance();
    return distance === null ? state.target : zoomFromPinch(state.zoom, state.distance, distance);
  }

  // Whether the fingers have moved apart or together far enough to call it a pinch.
  function recognizePinch(state: Pinch) {
    const distance = currentDistance();
    if (distance !== null && isPinch(state.distance, distance)) state.recognized = true;
    return state.recognized;
  }

  // Two fingers that kept their distance and moved sideways turn the page.
  function slideTwoFingers(state: Pinch) {
    const [first, second] = [...touches.current.values()];
    if (!first || !second) return;
    const middle = midpointOf(first, second);
    const direction = swipeDirection(middle.x - state.middle.x, middle.y - state.middle.y);
    if (direction) onSwipe(direction);
  }

  // The fingers move many times per frame, the preview is only scaled once per frame.
  function schedulePinch() {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const state = pinch.current;
      if (!state || !recognizePinch(state)) return;
      state.target = currentTarget(state);
      previewScale(state);
    });
  }

  // The fingers are lifted: the page takes the zoom of the preview. The preview stays until the page
  // has its new size.
  function finishPinch(state: Pinch) {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    if (!recognizePinch(state)) {
      slideTwoFingers(state);
      return;
    }
    state.target = currentTarget(state);
    const content = contentRef.current;
    if (!content) return;
    const widthBefore = content.offsetWidth;
    zoomTo(state.target, state.anchor);
    const clear = () => {
      content.style.transform = "";
      content.style.transformOrigin = "";
      observer.disconnect();
      clearTimeout(timer);
      settle.current = null;
    };
    const observer = new ResizeObserver(() => {
      if (content.offsetWidth !== widthBefore) clear();
    });
    observer.observe(content);
    const timer = setTimeout(clear, PREVIEW_SETTLE_MS);
    settle.current = clear;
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
    const container = containerRef.current;
    const content = contentRef.current;
    if (touches.current.size !== 2 || !first || !second || !container || !content) return;
    // A pinch that starts while the last preview still waits for its page takes over from it.
    settle.current?.();
    const middle = midpointOf(first, second);
    const area = container.getBoundingClientRect();
    const page = content.getBoundingClientRect();
    pinch.current = {
      distance: distanceBetween(first, second),
      zoom: zoomRef.current,
      origin: { x: middle.x - page.left, y: middle.y - page.top },
      anchor: { x: middle.x - area.left, y: middle.y - area.top },
      target: zoomRef.current,
      middle,
      recognized: false,
    };
  }

  function move(event: PointerEventOnPage) {
    if (!touches.current.has(event.pointerId)) return;
    touches.current.set(event.pointerId, pointOf(event));
    if (pinch.current) schedulePinch();
  }

  function end(event: PointerEventOnPage, finished: boolean) {
    if (pinch.current) {
      const state = pinch.current;
      pinch.current = null;
      finishPinch(state);
    }
    touches.current.delete(event.pointerId);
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
