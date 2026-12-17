import { Loader2 } from "lucide-react";
import { Accordion } from "@/shared/ui/accordion";
import { FormMessage } from "@/shared/ui/form-parts";
import { RetryIconButton } from "@/shared/ui/retry-icon-button";
import type { Answer, AnswerQuestionResult } from "../application/answer-question";
import type { SourceSearchResult } from "../application/search-notebook";
import { AnswerCard } from "./answer-card";
import { ContradictingAnswers } from "./contradicting-answers";
import { groupResult, type ResultGroups } from "./result-groups";
import {
  NOT_REWRITTEN_NOTICE,
  describeSourceResult,
  noAnswerMessage,
  providerErrorMessage,
  refusalMessage,
} from "./search-messages";

type SourceRef = { id: string; name: string };

const noRetryYet = () => undefined;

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
  const groups = groupResult(result);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        <span className="text-muted-foreground">Gesucht nach: </span>
        {result.understood}
      </p>
      {result.rewritten ? null : (
        <p className="text-muted-foreground text-xs">{NOT_REWRITTEN_NOTICE}</p>
      )}
      {result.status === "no-answer" ? (
        <FormMessage>{noAnswerMessage(result.reason)}</FormMessage>
      ) : null}
      {result.status === "provider-error" ? (
        <FormMessage>{providerErrorMessage(result.reason)}</FormMessage>
      ) : null}
      <Groups
        groups={groups}
        open={result.status !== "answered"}
        deletedSourceIds={deletedSourceIds}
      />
    </div>
  );
}

type GroupsProps = {
  groups: ResultGroups;
  open: boolean;
  deletedSourceIds: ReadonlySet<string>;
};

function Groups({ groups, open, deletedSourceIds }: Readonly<GroupsProps>) {
  return (
    <>
      {groups.successful.length > 0 ? (
        <Accordion
          title="Erfolgreiche Treffer"
          count={groups.successful.length}
          tone="success"
          defaultOpen
        >
          <Answers answers={groups.successful} deletedSourceIds={deletedSourceIds} />
        </Accordion>
      ) : null}
      {groups.contradicting.length > 0 ? (
        <ContradictingAnswers answers={groups.contradicting} deletedSourceIds={deletedSourceIds} />
      ) : null}
      {groups.uncertain.length > 0 ? (
        <Accordion
          title="Unsichere Treffer"
          count={groups.uncertain.length}
          tone="warning"
          defaultOpen={open}
        >
          <SourceResults sources={groups.uncertain} />
        </Accordion>
      ) : null}
      {groups.errors.length > 0 ? (
        <Accordion title="Fehler" count={groups.errors.length} tone="danger">
          <SourceResults sources={groups.errors} withRetry />
        </Accordion>
      ) : null}
    </>
  );
}

function Answers({
  answers,
  deletedSourceIds,
}: Readonly<{ answers: Answer[]; deletedSourceIds: ReadonlySet<string> }>) {
  return (
    <div className="flex flex-col gap-3">
      {answers.map((answer) => (
        <AnswerCard key={answer.text} answer={answer} deletedSourceIds={deletedSourceIds} />
      ))}
    </div>
  );
}

function SourceResults({
  sources,
  withRetry = false,
}: Readonly<{ sources: SourceSearchResult[]; withRetry?: boolean }>) {
  return (
    <ul className="flex flex-col gap-2">
      {sources.map((source) => (
        <li key={source.sourceId} className="flex items-center justify-between gap-2 text-sm">
          <span>
            <span className="font-medium break-words">{source.sourceName}</span>
            <span className="text-muted-foreground block text-xs">
              {describeSourceResult(source)}
            </span>
          </span>
          {/* Placeholder until the retry arrives with #89: the button is shown, but cannot be used yet. */}
          {withRetry ? <RetryIconButton onClick={noRetryYet} disabled /> : null}
        </li>
      ))}
    </ul>
  );
}
