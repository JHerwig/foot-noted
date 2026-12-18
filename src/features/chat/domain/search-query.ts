export const MAX_SEARCH_TERMS = 12;
export const MAX_TERM_LENGTH = 60;
const MIN_FALLBACK_WORD_LENGTH = 3;

// Characters that mean something in the search syntax. Dropped, so a term can never change the
// structure of the query.
const SYNTAX = /["()|&!<>:*\\]/g;
const WHITESPACE = /\s+/g;
// A dash in front of a word means "not" in the search syntax.
const LEADING_DASH = /(^|\s)-+/g;
const WORD = /[\p{L}\p{N}]+/gu;

function cleanTerm(term: string): string {
  return term
    .replace(SYNTAX, " ")
    .replace(LEADING_DASH, "$1")
    .replace(WHITESPACE, " ")
    .trim()
    .slice(0, MAX_TERM_LENGTH)
    .trim();
}

// Joins the terms with OR, as ADR 0010 asks. A term of several words stays a phrase. Returns an
// empty string when nothing usable is left.
export function buildSearchQuery(terms: string[]): string {
  const seen = new Set<string>();
  const parts: string[] = [];

  for (const raw of terms) {
    const term = cleanTerm(raw);
    const key = term.toLowerCase();
    if (term === "" || seen.has(key) || key === "or") continue;
    seen.add(key);
    parts.push(term.includes(" ") ? `"${term}"` : term);
    if (parts.length === MAX_SEARCH_TERMS) break;
  }
  return parts.join(" or ");
}

// Used when the model could not produce search terms: the words of the question itself.
export function termsFromQuestion(question: string): string[] {
  return (question.match(WORD) ?? []).filter((word) => word.length >= MIN_FALLBACK_WORD_LENGTH);
}
