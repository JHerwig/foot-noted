import { describe, expect, it } from "vitest";
import {
  accumulateWheel,
  clampZoom,
  distanceBetween,
  isPinch,
  midpointOf,
  scrollAfterZoom,
  scrollForDrag,
  stepZoom,
  zoomFromPinch,
} from "./viewer-zoom";

describe("clampZoom", () => {
  it("keeps the zoom between 100 % and 300 %", () => {
    expect(clampZoom(2)).toBe(2);
    expect(clampZoom(0.5)).toBe(1);
    expect(clampZoom(7)).toBe(3);
  });

  it("falls back to 100 % for something that is no number", () => {
    expect(clampZoom(Number.NaN)).toBe(1);
    expect(clampZoom(Number.POSITIVE_INFINITY)).toBe(1);
  });
});

describe("stepZoom", () => {
  it("moves by exactly one step of 25 %", () => {
    expect(stepZoom(1, 1)).toBe(1.25);
    expect(stepZoom(1.5, 1)).toBe(1.75);
    expect(stepZoom(1.5, -1)).toBe(1.25);
  });

  it("snaps a stepless zoom to the next step in the direction", () => {
    expect(stepZoom(1.37, 1)).toBe(1.5);
    expect(stepZoom(1.37, -1)).toBe(1.25);
  });

  it("stops at both ends", () => {
    expect(stepZoom(3, 1)).toBe(3);
    expect(stepZoom(1, -1)).toBe(1);
  });
});

describe("zoomFromPinch", () => {
  it("scales the start zoom by how far the fingers moved apart", () => {
    expect(zoomFromPinch(1, 100, 200)).toBe(2);
    expect(zoomFromPinch(2, 200, 100)).toBe(1);
  });

  it("stays inside the limits", () => {
    expect(zoomFromPinch(2, 100, 900)).toBe(3);
    expect(zoomFromPinch(1.5, 100, 10)).toBe(1);
  });

  it("keeps the zoom when there was no distance to start from", () => {
    expect(zoomFromPinch(1.5, 0, 120)).toBe(1.5);
  });
});

describe("distanceBetween and midpointOf", () => {
  it("measures the distance of two points", () => {
    expect(distanceBetween({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });

  it("finds the point in the middle", () => {
    expect(midpointOf({ x: 10, y: 20 }, { x: 30, y: 60 })).toEqual({ x: 20, y: 40 });
  });
});

describe("scrollAfterZoom", () => {
  it("keeps the point under the anchor where it was", () => {
    // The point at 100 + 50 on a page zoomed to 2 is at 300 once zoomed to 4, so 300 - 50 is left.
    expect(scrollAfterZoom({ left: 100, top: 40 }, { x: 50, y: 10 }, 2, 4)).toEqual({
      left: 250,
      top: 90,
    });
  });

  it("scrolls back towards the origin when zooming out", () => {
    expect(scrollAfterZoom({ left: 250, top: 90 }, { x: 50, y: 10 }, 4, 2)).toEqual({
      left: 100,
      top: 40,
    });
  });

  it("never scrolls to a negative position", () => {
    expect(scrollAfterZoom({ left: 0, top: 0 }, { x: 50, y: 50 }, 2, 1)).toEqual({
      left: 0,
      top: 0,
    });
  });
});

describe("scrollForDrag", () => {
  it("moves the page with the pointer, so the scroll goes the other way", () => {
    expect(scrollForDrag({ left: 100, top: 100 }, { x: 50, y: 50 }, { x: 70, y: 30 })).toEqual({
      left: 80,
      top: 120,
    });
  });

  it("never scrolls to a negative position", () => {
    expect(scrollForDrag({ left: 10, top: 10 }, { x: 0, y: 0 }, { x: 40, y: 40 })).toEqual({
      left: 0,
      top: 0,
    });
  });
});

describe("accumulateWheel", () => {
  it("turns one notch of the wheel into one step, upwards zooms in", () => {
    expect(accumulateWheel(0, -100, 0)).toEqual({ steps: 1, rest: 0 });
    expect(accumulateWheel(0, 100, 0)).toEqual({ steps: -1, rest: 0 });
  });

  it("collects the small deltas of a trackpad until they make a notch", () => {
    const first = accumulateWheel(0, -40, 0);
    expect(first).toEqual({ steps: 0, rest: -40 });
    const second = accumulateWheel(first.rest, -70, 0);
    expect(second.steps).toBe(1);
    expect(second.rest).toBeCloseTo(-10);
  });

  it("counts a wheel that reports lines instead of pixels", () => {
    expect(accumulateWheel(0, -3, 1).steps).toBe(1);
  });
});

describe("isPinch", () => {
  it("is a pinch once the fingers moved 10 px towards or away from each other", () => {
    expect(isPinch(100, 110)).toBe(true);
    expect(isPinch(100, 90)).toBe(true);
    expect(isPinch(300, 180)).toBe(true);
  });

  it("is not a pinch while the distance only wobbles, e.g. in a slide", () => {
    expect(isPinch(100, 100)).toBe(false);
    expect(isPinch(100, 105)).toBe(false);
    expect(isPinch(100, 95)).toBe(false);
  });
});
