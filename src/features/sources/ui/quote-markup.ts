import type { QuoteRange } from "@/shared/quote/quote-text";

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ESCAPES[char] ?? char);
}

// react-pdf takes the markup of each text item of the text layer. The text comes from the PDF,
// so it is escaped; the only tag that can appear is the mark.
export function markupForItem(
  text: string,
  itemIndex: number,
  ranges: readonly QuoteRange[],
): string {
  const range = ranges.find((candidate) => candidate.itemIndex === itemIndex);
  if (!range) return escapeHtml(text);

  return (
    escapeHtml(text.slice(0, range.start)) +
    `<mark>${escapeHtml(text.slice(range.start, range.end))}</mark>` +
    escapeHtml(text.slice(range.end))
  );
}
