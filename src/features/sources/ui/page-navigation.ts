const FIRST_PAGE = 1;
const MIN_PAGES_FOR_NAVIGATION = 2;

// A single page has nothing to navigate, and until the count is known the bar would only flicker.
export function showsPageNavigation(pageCount: number | null): boolean {
  return pageCount !== null && pageCount >= MIN_PAGES_FOR_NAVIGATION;
}

// Keeps a typed or computed page number inside the document. Until the page count is known, only
// the lower bound applies.
export function clampPage(requested: number, pageCount: number | null): number {
  if (!Number.isFinite(requested)) return FIRST_PAGE;
  const whole = Math.trunc(requested);
  const upper = pageCount ?? Number.POSITIVE_INFINITY;
  return Math.min(Math.max(whole, FIRST_PAGE), upper);
}
