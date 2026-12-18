// The search configurations the database knows (ADR 0010). Anything else is searched without
// stemming, which still finds exact words.
export const SEARCH_LANGUAGES = ["german", "english", "simple"] as const;
export type SearchLanguage = (typeof SEARCH_LANGUAGES)[number];

const GERMAN_STOPWORDS = new Set([
  "der",
  "die",
  "das",
  "und",
  "ist",
  "nicht",
  "ein",
  "eine",
  "mit",
  "von",
  "zu",
  "den",
  "dem",
  "auf",
  "für",
  "sich",
  "auch",
  "als",
  "wird",
  "werden",
  "bei",
  "oder",
  "wenn",
  "nach",
  "über",
]);
const ENGLISH_STOPWORDS = new Set([
  "the",
  "and",
  "is",
  "are",
  "of",
  "to",
  "in",
  "that",
  "it",
  "for",
  "with",
  "as",
  "was",
  "be",
  "this",
  "on",
  "not",
  "by",
  "or",
  "from",
  "which",
  "have",
  "an",
]);

// Fewer hits than this say too little about the language of a text.
const MIN_STOPWORD_HITS = 5;
const WORD = /[\p{L}]+/gu;

function hits(words: string[], stopwords: Set<string>): number {
  return words.filter((word) => stopwords.has(word)).length;
}

export function detectLanguage(text: string): SearchLanguage {
  const words = text.toLowerCase().match(WORD) ?? [];
  const german = hits(words, GERMAN_STOPWORDS);
  const english = hits(words, ENGLISH_STOPWORDS);

  if (Math.max(german, english) < MIN_STOPWORD_HITS) return "simple";
  return german >= english ? "german" : "english";
}
