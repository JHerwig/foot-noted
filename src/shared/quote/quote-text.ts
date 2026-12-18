// A quote shorter than this proves nothing: "die" occurs on every page.
export const MIN_QUOTE_CHARS = 12;

// Differences that come from the PDF or from how a model copies text, not from the wording:
// hyphenation at the end of a line, typographic quotes and dashes, and any kind of whitespace.
// The server checks quotes with these rules and the viewer marks them with the same ones, so a
// confirmed quote is also found on the page.
const FOLDS: readonly (readonly [RegExp, string])[] = [
  [/­/g, ""],
  // A word the PDF broke across two lines: "Kündi-\ngungsfrist".
  [/(?<=\p{L})-\s+(?=\p{Ll})/gu, ""],
  [/[‘’‚‛]/g, "'"],
  [/[“”„‟«»]/g, '"'],
  [/[‐-―−]/g, "-"],
  [/\s+/g, " "],
  [/^ | $/g, ""],
];

// A normalized text and, for each of its characters, the index of the character it came from.
type Tracked = { text: string; origin: number[] };

function track(raw: string): Tracked {
  const text: string[] = [];
  const origin: number[] = [];
  // Marks stay with their base letter, because NFKC may combine them.
  for (const cluster of raw.matchAll(/\P{M}\p{M}*|\p{M}+/gu)) {
    for (const char of cluster[0].normalize("NFKC")) {
      text.push(char);
      origin.push(cluster.index);
    }
  }
  return { text: text.join(""), origin };
}

function fold(tracked: Tracked, pattern: RegExp, replacement: string): Tracked {
  let text = "";
  const origin: number[] = [];
  let cursor = 0;
  const append = (from: number, to: number) => {
    text += tracked.text.slice(from, to);
    origin.push(...tracked.origin.slice(from, to));
  };
  for (const match of tracked.text.matchAll(pattern)) {
    append(cursor, match.index);
    text += replacement;
    origin.push(...Array.from(replacement, () => tracked.origin[match.index] ?? 0));
    cursor = match.index + match[0].length;
  }
  append(cursor, tracked.text.length);
  return { text, origin };
}

function normalizeTracked(raw: string): Tracked {
  return FOLDS.reduce(
    (tracked, [pattern, replacement]) => fold(tracked, pattern, replacement),
    track(raw),
  );
}

export function normalizeForQuote(text: string): string {
  return normalizeTracked(text).text;
}

export type QuoteRange = { itemIndex: number; start: number; end: number };

export type QuoteLocation =
  { status: "found"; ranges: QuoteRange[] } | { status: "not-found" } | { status: "ambiguous" };

const ITEM_SEPARATOR = " ";

// Finds a quote in the text items of a page. It is only found if it appears exactly once, because
// marking the wrong one of two identical passages would be worse than marking none. The ranges
// are offsets inside the raw text of each item.
export function locateQuote(items: readonly string[], quote: string): QuoteLocation {
  const needle = normalizeForQuote(quote);
  if (needle.length < MIN_QUOTE_CHARS) return { status: "not-found" };

  const raw = items.join(ITEM_SEPARATOR);
  const haystack = normalizeTracked(raw);
  const first = haystack.text.indexOf(needle);
  if (first === -1) return { status: "not-found" };
  if (haystack.text.indexOf(needle, first + 1) !== -1) return { status: "ambiguous" };

  const from = haystack.origin[first] ?? 0;
  const lastChar = haystack.origin[first + needle.length - 1] ?? from;
  return { status: "found", ranges: rangesInItems(items, from, lastChar + 1) };
}

function rangesInItems(items: readonly string[], from: number, to: number): QuoteRange[] {
  const ranges: QuoteRange[] = [];
  let offset = 0;
  items.forEach((item, itemIndex) => {
    const start = Math.max(from - offset, 0);
    const end = Math.min(to - offset, item.length);
    if (end > start) ranges.push({ itemIndex, start, end });
    offset += item.length + ITEM_SEPARATOR.length;
  });
  return ranges;
}
