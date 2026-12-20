import type { Answer, AnswerQuestionResult } from "../application/answer-question";
import type { SourceSearchResult } from "../application/search-notebook";

type Found = Extract<SourceSearchResult, { status: "found" }>;
type NotSearched = Extract<SourceSearchResult, { status: "not-ready" | "failed" }>;

export type ResultGroups = {
  // One answer with a confirmed citation.
  successful: Answer[];
  // Several answers: the sources disagree, and none of them is marked as the right one.
  contradicting: Answer[];
  // Sources with a passage that no shown answer cites.
  uncertain: Found[];
  errors: NotSearched[];
};

export type SearchedResult = Extract<
  AnswerQuestionResult,
  { status: "answered" | "no-answer" | "provider-error" }
>;

function citedSourceIds(answers: Answer[]): Set<string> {
  return new Set(
    answers.flatMap((answer) => answer.citations.map((citation) => citation.sourceId)),
  );
}

// Sources without a matching passage are left out on purpose: they are neither a result nor a
// problem, and with many sources they would only bury the ones that matter.
export function groupResult(result: SearchedResult): ResultGroups {
  const answers = result.status === "answered" ? result.answers : [];
  const cited = citedSourceIds(answers);
  const groups: ResultGroups = {
    successful: answers.length === 1 ? answers : [],
    contradicting: answers.length > 1 ? answers : [],
    uncertain: [],
    errors: [],
  };

  for (const source of result.sources) {
    if (source.status === "found") {
      if (result.status !== "provider-error" && !cited.has(source.sourceId)) {
        groups.uncertain.push(source);
      }
    } else if (source.status !== "no-match") {
      groups.errors.push(source);
    }
  }
  return groups;
}
