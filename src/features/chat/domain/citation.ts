// A quote shorter than this proves nothing: "die" occurs on every page.
export const MIN_QUOTE_CHARS = 12;

const WHITESPACE = /\s+/g;
const SOFT_HYPHEN = /­/g;
const CURLY_SINGLE = /[‘’‚‛]/g;
const CURLY_DOUBLE = /[“”„‟«»]/g;
const DASHES = /[‐-―−]/g;
// A word the PDF broke across two lines: "Kündi-\ngungsfrist".
const LINE_BREAK_HYPHEN = /(\p{L})-\s+(\p{Ll})/gu;

// Differences that come from the PDF or from how a model copies text, not from the wording:
// line breaks, hyphenation at the end of a line, typographic quotes and dashes.
export function normalizeForQuote(text: string): string {
  return text
    .normalize("NFKC")
    .replace(SOFT_HYPHEN, "")
    .replace(LINE_BREAK_HYPHEN, "$1$2")
    .replace(CURLY_SINGLE, "'")
    .replace(CURLY_DOUBLE, '"')
    .replace(DASHES, "-")
    .replace(WHITESPACE, " ")
    .trim();
}

// Confirmed means: the words are on that page of that source. This proves the quote exists, not
// that the answer reads it correctly (ADR 0002), which is why the user can open the place.
export function quoteAppearsOnPage(quote: string, pageText: string): boolean {
  const needle = normalizeForQuote(quote);
  if (needle.length < MIN_QUOTE_CHARS) return false;
  return normalizeForQuote(pageText).includes(needle);
}
