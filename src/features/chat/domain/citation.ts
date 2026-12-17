import { MIN_QUOTE_CHARS, normalizeForQuote } from "@/shared/quote/quote-text";

export { MIN_QUOTE_CHARS, normalizeForQuote };

// Confirmed means: the words are on that page of that source. This proves the quote exists, not
// that the answer reads it correctly (ADR 0002), which is why the user can open the place.
export function quoteAppearsOnPage(quote: string, pageText: string): boolean {
  const needle = normalizeForQuote(quote);
  if (needle.length < MIN_QUOTE_CHARS) return false;
  return normalizeForQuote(pageText).includes(needle);
}
