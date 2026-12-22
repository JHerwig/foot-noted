import { z } from "zod";
import type { AnswerQuestionResult } from "./answer-question";
import type { QuestionContext } from "./rewrite-question";
import type { SourceSearchResult } from "./search-notebook";

// How many earlier questions a follow-up gets as context.
export const HISTORY_CONTEXT_EXCHANGES = 6;

// What is kept of an outcome: the three results that belong in a history. Refusals such as an
// empty question are only shown once.
export type StoredResult = Extract<
  AnswerQuestionResult,
  { status: "answered" | "no-answer" | "provider-error" }
>;

export type Exchange = { id: string; question: string; result: StoredResult };

const citationSchema = z.object({
  sourceId: z.string(),
  sourceName: z.string(),
  pageNumber: z.number(),
  quote: z.string(),
});

const sourceResultSchema = z.object({ sourceId: z.string(), sourceName: z.string() }).and(
  z.discriminatedUnion("status", [
    z.object({
      status: z.literal("found"),
      hits: z.array(
        z.object({
          pageNumber: z.number(),
          chunkIndex: z.number(),
          text: z.string(),
          rank: z.number(),
        }),
      ),
    }),
    z.object({ status: z.literal("no-match") }),
    z.object({ status: z.literal("not-ready"), reason: z.literal("processing") }),
    z.object({ status: z.literal("failed") }),
  ]),
);

const searchedShape = {
  understood: z.string(),
  rewritten: z.boolean(),
  sources: z.array(sourceResultSchema),
};

export const storedResultSchema: z.ZodType<StoredResult> = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("answered"),
    answers: z.array(z.object({ text: z.string(), citations: z.array(citationSchema) })),
    provider: z.string().optional(),
    ...searchedShape,
  }),
  z.object({
    status: z.literal("no-answer"),
    reason: z.enum(["no-passage", "unconfirmed"]),
    provider: z.string().optional(),
    ...searchedShape,
  }),
  z.object({
    status: z.literal("provider-error"),
    reason: z.enum([
      "rate-limited",
      "timeout",
      "unavailable",
      "invalid-output",
      "invalid-key",
      "no-credit",
      "pool-empty",
    ]),
    ...searchedShape,
  }),
]);

export function isStorable(result: AnswerQuestionResult): result is StoredResult {
  return (
    result.status === "answered" ||
    result.status === "no-answer" ||
    result.status === "provider-error"
  );
}

// The passages of the sources are only needed to build the answer. Neither the history nor the
// browser needs them, only which pages had a hit.
function withoutHitTexts(source: SourceSearchResult): SourceSearchResult {
  return source.status === "found"
    ? { ...source, hits: source.hits.map((hit) => ({ ...hit, text: "" })) }
    : source;
}

export function forDisplay(result: StoredResult): StoredResult {
  return { ...result, sources: result.sources.map(withoutHitTexts) };
}

// Implemented by the infrastructure layer as the signed-in user. Oldest first. Throws on failure.
export type HistoryReader = {
  list(notebookId: string): Promise<Exchange[]>;
};

// Implemented by the infrastructure layer with elevated rights. All only touch the notebook of
// `ownerId`. Throw on failure.
export type HistoryWriter = {
  append(
    notebookId: string,
    ownerId: string,
    question: string,
    result: StoredResult,
  ): Promise<string>;
  clear(notebookId: string, ownerId: string): Promise<void>;
  // Swaps the outcome of an earlier question, e.g. after a retry.
  replace(
    exchangeId: string,
    notebookId: string,
    ownerId: string,
    result: StoredResult,
  ): Promise<void>;
};

const idSchema = z.uuid();

export type LoadHistoryResult = { status: "ok"; exchanges: Exchange[] } | { status: "unavailable" };

export async function loadHistory(
  notebookId: string,
  deps: { history: HistoryReader },
): Promise<LoadHistoryResult> {
  if (!idSchema.safeParse(notebookId).success) return { status: "ok", exchanges: [] };

  try {
    return { status: "ok", exchanges: await deps.history.list(notebookId) };
  } catch {
    return { status: "unavailable" };
  }
}

// What a follow-up knows about the conversation: the last questions and how they were understood.
export function contextOf(exchanges: Exchange[]): { question: string; understood: string }[] {
  return exchanges
    .slice(-HISTORY_CONTEXT_EXCHANGES)
    .map((exchange) => ({ question: exchange.question, understood: exchange.result.understood }));
}

export async function clearHistory(
  notebookId: string,
  ownerId: string,
  deps: { history: Pick<HistoryWriter, "clear"> },
): Promise<"cleared" | "unavailable"> {
  if (!idSchema.safeParse(notebookId).success) return "cleared";

  try {
    await deps.history.clear(notebookId, ownerId);
    return "cleared";
  } catch {
    return "unavailable";
  }
}

// What the browser gets for a new question. Without an id the outcome could not be kept, so it
// is shown once and cannot be retried.
export type AskOutcome = { result: AnswerQuestionResult; exchangeId: string | null };

export type RetryResult =
  | { status: "retried"; result: AnswerQuestionResult }
  | { status: "not-found" }
  | { status: "unavailable" };

// Asks an earlier question again, with the questions before it as context, and swaps the stored
// outcome if the new one belongs in a history. Whatever failed before gets another chance, and
// the contradiction check runs again on the full result.
export async function retryExchange(
  input: { notebookId: string; exchangeId: string; ownerId: string },
  deps: {
    history: HistoryReader & Pick<HistoryWriter, "replace">;
    answer: (question: string, context: QuestionContext[]) => Promise<AnswerQuestionResult>;
  },
): Promise<RetryResult> {
  if (!idSchema.safeParse(input.notebookId).success) return { status: "not-found" };

  try {
    const exchanges = await deps.history.list(input.notebookId);
    const index = exchanges.findIndex((exchange) => exchange.id === input.exchangeId);
    const exchange = exchanges[index];
    if (!exchange) return { status: "not-found" };

    const result = await deps.answer(exchange.question, contextOf(exchanges.slice(0, index)));
    if (isStorable(result)) {
      await deps.history.replace(exchange.id, input.notebookId, input.ownerId, result);
    }
    return { status: "retried", result };
  } catch {
    return { status: "unavailable" };
  }
}
