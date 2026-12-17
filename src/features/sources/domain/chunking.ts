export type Chunk = { pageNumber: number; chunkIndex: number; text: string };

export const CHUNK_TARGET_CHARS = 1200;
// The last sentence of a chunk is repeated at the start of the next one, so that a passage on a
// chunk boundary is found from either side. Longer sentences are not repeated.
export const CHUNK_OVERLAP_MAX_CHARS = 200;

const SENTENCE_BOUNDARY = /(?<=[.!?])\s+/;
const WHITESPACE = /\s+/g;

// Cuts a sentence that is longer than a chunk at the last space that fits.
function splitLongSentence(sentence: string): string[] {
  const parts: string[] = [];
  let rest = sentence;
  while (rest.length > CHUNK_TARGET_CHARS) {
    const space = rest.lastIndexOf(" ", CHUNK_TARGET_CHARS);
    const cut = space > 0 ? space : CHUNK_TARGET_CHARS;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

function sentencesOf(text: string): string[] {
  return text
    .replace(WHITESPACE, " ")
    .trim()
    .split(SENTENCE_BOUNDARY)
    .filter((sentence) => sentence !== "")
    .flatMap(splitLongSentence);
}

function chunkTexts(sentences: string[]): string[] {
  const chunks: string[][] = [];
  let current: string[] = [];
  let length = 0;

  for (const sentence of sentences) {
    const added = sentence.length + (current.length > 0 ? 1 : 0);
    if (current.length > 0 && length + added > CHUNK_TARGET_CHARS) {
      chunks.push(current);
      const last = current[current.length - 1] ?? "";
      current = last.length <= CHUNK_OVERLAP_MAX_CHARS ? [last] : [];
      length = current.join(" ").length;
    }
    length += sentence.length + (current.length > 0 ? 1 : 0);
    current.push(sentence);
  }
  if (current.length > 0) chunks.push(current);
  return chunks.map((parts) => parts.join(" "));
}

// A chunk never spans two pages, so every hit names the page it can be cited on.
// Pages without text produce no chunk.
export function chunkPages(pages: { pageNumber: number; text: string }[]): Chunk[] {
  const chunks: Chunk[] = [];
  for (const page of pages) {
    for (const text of chunkTexts(sentencesOf(page.text))) {
      chunks.push({ pageNumber: page.pageNumber, chunkIndex: chunks.length, text });
    }
  }
  return chunks;
}
