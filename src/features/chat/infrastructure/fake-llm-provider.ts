import type { LlmProvider, LlmRequest, LlmResult } from "../application/llm-provider";
import { termsFromQuestion } from "../domain/search-query";

const ZERO_USAGE = { inputTokens: 0, outputTokens: 0 };
const PASSAGE = /<passage source="([^"]+)" name="([^"]*)" page="(\d+)">\n([\s\S]*?)\n<\/passage>/g;
const MIN_QUOTE_CHARS = 12;
const QUOTE_MAX_CHARS = 120;
// A question that asks for a contradiction makes the fake answer once per source, as if the
// sources disagreed.
const CONTRADICTION_HINT = /widerspruch/i;

// Phrases in a question that make the fake fail, so that the tests can reach the error paths: the
// first always, the second only the first time it sees the same prompt. The third is an own key
// without balance: it fails unless the own key is left out (`skipOwnKey`).
const ALWAYS_TIMEOUT = "[Timeout]";
const NO_CREDIT = "[Kein-Guthaben]";
const LIMIT_ONCE = "[Einmal-Limit]";
const limitedOnce = new Set<string>();

export type FakeLlmOptions = { delayMs: number; skipOwnKey?: boolean };

function unescapeText(value: string): string {
  return value.replaceAll("&lt;", "<").replaceAll("&amp;", "&");
}

type FakeAnswer = {
  text: string;
  citations: { sourceId: string; page: number; quote: string }[];
};

// The first sentence of a passage, quoted as it stands. Nothing for a passage that has none worth
// quoting.
function answerFor(match: RegExpMatchArray): FakeAnswer | null {
  const [, sourceId = "", name = "", page = "0", text = ""] = match;
  const passage = unescapeText(text);
  const sentence = passage.split(/(?<=[.!?])\s/)[0] ?? passage;
  const quote = sentence.slice(0, QUOTE_MAX_CHARS);
  if (quote.length < MIN_QUOTE_CHARS) return null;

  return {
    text: `Laut ${unescapeText(name)}, Seite ${page}: ${quote}`,
    citations: [{ sourceId, page: Number(page), quote }],
  };
}

function answersFromPrompt(prompt: string): unknown {
  const matches = [...prompt.matchAll(PASSAGE)];
  const question = prompt.slice(prompt.lastIndexOf("Frage:"));
  const chosen = CONTRADICTION_HINT.test(question)
    ? matches.filter(
        (match, index) => matches.findIndex((other) => other[1] === match[1]) === index,
      )
    : matches.slice(0, 1);

  return { answers: chosen.flatMap((match) => answerFor(match) ?? []) };
}

// Candidate replies, tried in order. The first one that fits the schema of the request is the
// answer, so every use case gets a reply of the shape it asked for.
const NEW_QUESTION_LABEL = "Neue Frage:";

// A follow-up arrives with the history in front of the question.
function questionOf(prompt: string): string {
  const at = prompt.lastIndexOf(NEW_QUESTION_LABEL);
  return at < 0 ? prompt : prompt.slice(at + NEW_QUESTION_LABEL.length).trim();
}

function candidates(prompt: string): unknown[] {
  const question = questionOf(prompt);
  return [{ understood: question, terms: termsFromQuestion(question) }, answersFromPrompt(prompt)];
}

// A deterministic stand-in for the E2E tests: no network, no key, no randomness. It is never
// selected in production (see the environment validation).
export function createFakeLlmProvider(options: FakeLlmOptions): LlmProvider {
  return {
    async generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>> {
      if (options.delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, options.delayMs));
      }
      if (request.prompt.includes(ALWAYS_TIMEOUT)) return { status: "timeout" };
      if (request.prompt.includes(NO_CREDIT) && !options.skipOwnKey) return { status: "no-credit" };
      if (request.prompt.includes(LIMIT_ONCE) && !limitedOnce.has(request.prompt)) {
        limitedOnce.add(request.prompt);
        return { status: "rate-limited" };
      }
      for (const candidate of candidates(request.prompt)) {
        const parsed = request.schema.safeParse(candidate);
        if (parsed.success) return { status: "ok", value: parsed.data, usage: ZERO_USAGE };
      }
      return { status: "invalid-output" };
    },
  };
}
