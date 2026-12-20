export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;
export const ZOOM_STEP = 0.25;
// One notch of a mouse wheel reports about this many pixels.
const WHEEL_NOTCH_PX = 100;
// A wheel that counts in lines instead of pixels reports a few lines per notch.
const WHEEL_LINE_PX = 40;
const WHEEL_DELTA_MODE_LINES = 1;
// Two fingers count as a pinch once their distance changed by this much. Until then they may still
// be sliding sideways, where the distance only wobbles.
const PINCH_SLOP_PX = 10;

export type Point = { x: number; y: number };
export type ScrollPosition = { left: number; top: number };

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return MIN_ZOOM;
  return Math.min(Math.max(zoom, MIN_ZOOM), MAX_ZOOM);
}

// One step up or down on the grid of 25 %, also from a zoom between two steps.
export function stepZoom(zoom: number, direction: 1 | -1): number {
  const steps = zoom / ZOOM_STEP;
  const target = direction > 0 ? Math.floor(steps) + 1 : Math.ceil(steps) - 1;
  return clampZoom(target * ZOOM_STEP);
}

export function zoomFromPinch(startZoom: number, startDistance: number, distance: number): number {
  if (startDistance <= 0) return startZoom;
  return clampZoom((startZoom * distance) / startDistance);
}

export function isPinch(startDistance: number, distance: number): boolean {
  return Math.abs(distance - startDistance) >= PINCH_SLOP_PX;
}

export function distanceBetween(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function midpointOf(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

// The anchor is a point of the visible area. Scaling the page around the origin moves it, so the
// scroll position follows to keep the same spot of the page under it.
export function scrollAfterZoom(
  scroll: ScrollPosition,
  anchor: Point,
  oldZoom: number,
  newZoom: number,
): ScrollPosition {
  const ratio = newZoom / oldZoom;
  return {
    left: Math.max(0, (scroll.left + anchor.x) * ratio - anchor.x),
    top: Math.max(0, (scroll.top + anchor.y) * ratio - anchor.y),
  };
}

// Dragging moves the page with the pointer, so the visible part moves the other way.
export function scrollForDrag(
  startScroll: ScrollPosition,
  startPointer: Point,
  pointer: Point,
): ScrollPosition {
  return {
    left: Math.max(0, startScroll.left - (pointer.x - startPointer.x)),
    top: Math.max(0, startScroll.top - (pointer.y - startPointer.y)),
  };
}

// A mouse wheel sends one big delta per notch, a trackpad many small ones. Whole notches become
// steps (upwards zooms in), the rest waits for the next event.
export function accumulateWheel(
  accumulated: number,
  deltaY: number,
  deltaMode: number,
): { steps: number; rest: number } {
  const pixels = deltaMode === WHEEL_DELTA_MODE_LINES ? deltaY * WHEEL_LINE_PX : deltaY;
  const total = accumulated + pixels;
  const notches = Math.trunc(total / WHEEL_NOTCH_PX);
  return { steps: notches === 0 ? 0 : -notches, rest: total - notches * WHEEL_NOTCH_PX };
}
