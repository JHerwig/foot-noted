import { z } from "zod";
import type { AnswerQuestionResult } from "./answer-question";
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
    ...searchedShape,
  }),
  z.object({
    status: z.literal("no-answer"),
    reason: z.enum(["no-passage", "unconfirmed"]),
    ...searchedShape,
  }),
  z.object({
    status: z.literal("provider-error"),
    reason: z.enum(["rate-limited", "timeout", "unavailable", "invalid-output"]),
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

// Implemented by the infrastructure layer with elevated rights. Both only touch the notebook of
// `ownerId`. Throw on failure.
export type HistoryWriter = {
  append(
    notebookId: string,
    ownerId: string,
    question: string,
    result: StoredResult,
  ): Promise<void>;
  clear(notebookId: string, ownerId: string): Promise<void>;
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
