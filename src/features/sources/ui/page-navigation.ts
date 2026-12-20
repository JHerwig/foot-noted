const FIRST_PAGE = 1;
const MIN_PAGES_FOR_NAVIGATION = 2;
const SWIPE_MIN_DISTANCE_PX = 50;
// A swipe has to be clearly more horizontal than vertical, otherwise the user is scrolling.
const SWIPE_HORIZONTAL_DOMINANCE = 2;

// A single page has nothing to navigate, and until the count is known the bar would only flicker.
export function showsPageNavigation(pageCount: number | null): boolean {
  return pageCount !== null && pageCount >= MIN_PAGES_FOR_NAVIGATION;
}

// Which way a finger movement turns the page: to the left goes on, to the right goes back.
export function swipeDirection(deltaX: number, deltaY: number): "next" | "previous" | null {
  const distance = Math.abs(deltaX);
  if (distance < SWIPE_MIN_DISTANCE_PX) return null;
  if (distance < Math.abs(deltaY) * SWIPE_HORIZONTAL_DOMINANCE) return null;
  return deltaX < 0 ? "next" : "previous";
}

// Keeps a typed or computed page number inside the document. Until the page count is known, only
// the lower bound applies.
export function clampPage(requested: number, pageCount: number | null): number {
  if (!Number.isFinite(requested)) return FIRST_PAGE;
  const whole = Math.trunc(requested);
  const upper = pageCount ?? Number.POSITIVE_INFINITY;
  return Math.min(Math.max(whole, FIRST_PAGE), upper);
}
