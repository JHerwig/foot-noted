import { z } from "zod";
import { buildSearchQuery, termsFromQuestion } from "../domain/search-query";
import type { LlmProvider } from "./llm-provider";
import { rewriteQuestion, type QuestionContext } from "./rewrite-question";

export const MAX_QUESTION_LENGTH = 1000;
export const HITS_PER_SOURCE = 5;

export type SourceHit = { pageNumber: number; chunkIndex: number; text: string; rank: number };

export type NotebookSource = {
  id: string;
  name: string;
  status: "uploading" | "processing" | "ready" | "failed";
};

// Implemented by the infrastructure layer as the signed-in user, so only the sources of their own
// notebook are listed. Throws when the database is not reachable.
export type NotebookSourceLister = {
  list(notebookId: string): Promise<NotebookSource[]>;
};

// Implemented by the infrastructure layer as the signed-in user. Searches one source, best hit
// first. Throws when the search fails.
export type SourceSearcher = {
  search(sourceId: string, query: string, limit: number): Promise<SourceHit[]>;
};

export type SourceSearchResult = { sourceId: string; sourceName: string } & (
  | { status: "found"; hits: SourceHit[] }
  | { status: "no-match" }
  | { status: "not-ready"; reason: "processing" }
  | { status: "failed" }
);

export type SearchNotebookResult =
  | { status: "ok"; understood: string; rewritten: boolean; sources: SourceSearchResult[] }
  | { status: "invalid-question" }
  | { status: "no-sources" }
  | { status: "not-configured" }
  | { status: "unavailable" };

const idSchema = z.uuid();

async function searchOne(
  source: NotebookSource,
  query: string,
  searcher: SourceSearcher,
): Promise<SourceSearchResult> {
  const base = { sourceId: source.id, sourceName: source.name };
  if (source.status !== "ready") return { ...base, status: "not-ready", reason: "processing" };

  try {
    const hits = await searcher.search(source.id, query, HITS_PER_SOURCE);
    return hits.length > 0 ? { ...base, status: "found", hits } : { ...base, status: "no-match" };
  } catch {
    return { ...base, status: "failed" };
  }
}

// Looks into every source of the notebook on its own, so that each one is represented and one
// failing source does not hide the others. Failed sources are left out: their error is shown at
// the source itself and there is nothing to search in them. The sources of other users are never
// listed.
export async function searchNotebook(
  input: { notebookId: string; question: string; history?: QuestionContext[] },
  deps: { llm: LlmProvider; sources: NotebookSourceLister; searcher: SourceSearcher },
): Promise<SearchNotebookResult> {
  const question = input.question.trim();
  if (question === "" || question.length > MAX_QUESTION_LENGTH) {
    return { status: "invalid-question" };
  }
  if (!idSchema.safeParse(input.notebookId).success) return { status: "no-sources" };

  let sources: NotebookSource[];
  try {
    sources = await deps.sources.list(input.notebookId);
  } catch {
    return { status: "unavailable" };
  }
  const searchable = sources.filter((source) => source.status !== "failed");
  if (searchable.length === 0) return { status: "no-sources" };

  const rewritten = await rewriteQuestion(question, { llm: deps.llm }, input.history);
  if (rewritten.status === "not-configured") return { status: "not-configured" };

  const query = buildSearchQuery(rewritten.terms) || buildSearchQuery(termsFromQuestion(question));
  if (query === "") return { status: "invalid-question" };

  return {
    status: "ok",
    understood: rewritten.understood,
    rewritten: rewritten.rewritten,
    sources: await Promise.all(searchable.map((source) => searchOne(source, query, deps.searcher))),
  };
}
