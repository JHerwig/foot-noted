import { Loader2 } from "lucide-react";
import { FormMessage } from "@/shared/ui/form-parts";
import type { Answer, AnswerQuestionResult } from "../application/answer-question";
import type { SourceSearchResult } from "../application/search-notebook";
import { AnswerCard } from "./answer-card";
import { ContradictingAnswers } from "./contradicting-answers";
import {
  NOT_REWRITTEN_NOTICE,
  NO_ANSWER_MESSAGE,
  describeSourceResult,
  providerErrorMessage,
  refusalMessage,
} from "./search-messages";

type SourceRef = { id: string; name: string };

export function Progress({ sources }: Readonly<{ sources: SourceRef[] }>) {
  return (
    <ul className="flex flex-col gap-2" aria-label="Quellen werden durchsucht">
      {sources.map((source) => (
        <li key={source.id} className="flex items-center gap-2 text-sm">
          <Loader2 aria-hidden className="size-4 animate-spin" />
          <span className="break-words">{source.name}</span>
          <span className="text-muted-foreground">wird durchsucht …</span>
        </li>
      ))}
    </ul>
  );
}

type OutcomeProps = {
  result: AnswerQuestionResult;
  // Sources that are gone: their citations stay, struck through.
  deletedSourceIds: ReadonlySet<string>;
};

export function Outcome({ result, deletedSourceIds }: Readonly<OutcomeProps>) {
  if (
    result.status !== "answered" &&
    result.status !== "no-answer" &&
    result.status !== "provider-error"
  ) {
    return <FormMessage>{refusalMessage(result.status)}</FormMessage>;
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        <span className="text-muted-foreground">Gesucht nach: </span>
        {result.understood}
      </p>
      {result.rewritten ? null : (
        <p className="text-muted-foreground text-xs">{NOT_REWRITTEN_NOTICE}</p>
      )}
      {result.status === "answered" ? (
        <Answers answers={result.answers} deletedSourceIds={deletedSourceIds} />
      ) : null}
      {result.status === "no-answer" ? <FormMessage>{NO_ANSWER_MESSAGE}</FormMessage> : null}
      {result.status === "provider-error" ? (
        <FormMessage>{providerErrorMessage(result.reason)}</FormMessage>
      ) : null}
      <SourceResults sources={result.sources} />
    </div>
  );
}

function Answers({
  answers,
  deletedSourceIds,
}: Readonly<{ answers: Answer[]; deletedSourceIds: ReadonlySet<string> }>) {
  const [first, ...others] = answers;
  return (
    <>
      {first ? <AnswerCard answer={first} deletedSourceIds={deletedSourceIds} /> : null}
      <ContradictingAnswers answers={others} deletedSourceIds={deletedSourceIds} />
    </>
  );
}

function SourceResults({ sources }: Readonly<{ sources: SourceSearchResult[] }>) {
  return (
    <details open className="text-sm">
      <summary className="text-muted-foreground min-h-11 cursor-pointer py-2">
        Durchsuchte Quellen ({sources.length})
      </summary>
      <ul className="flex flex-col gap-2">
        {sources.map((source) => (
          <li key={source.sourceId} className="border-line bg-card rounded-lg border p-3">
            <span className="font-medium break-words">{source.sourceName}</span>
            <span className="text-muted-foreground block text-xs">
              {describeSourceResult(source)}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
