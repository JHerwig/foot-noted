const NON_WORD = /[^\p{L}\p{N}]+/gu;

function normalize(question: string): string {
  return question.toLowerCase().replace(NON_WORD, " ").trim();
}

// Compares the asked and the understood question while ignoring case, punctuation and whitespace.
export function isSameQuestion(asked: string, understood: string): boolean {
  return normalize(asked) === normalize(understood);
}
