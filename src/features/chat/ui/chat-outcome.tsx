import { Loader2 } from "lucide-react";
import { Accordion } from "@/shared/ui/accordion";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-parts";
import { RetryIconButton } from "@/shared/ui/retry-icon-button";
import { OpenInViewerButton } from "@/shared/viewer/open-in-viewer-button";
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

const FIRST_PAGE = 1;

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
  // Asks the question again. Without it, nothing offers a retry (e.g. for a one-time message).
  onRetry?: () => void;
  retrying?: boolean;
  // Sources that are gone: their citations stay, struck through.
  deletedSourceIds: ReadonlySet<string>;
};

export function Outcome({
  result,
  deletedSourceIds,
  onRetry,
  retrying = false,
}: Readonly<OutcomeProps>) {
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
      {result.status === "provider-error" && onRetry ? (
        <RetryButton onRetry={onRetry} retrying={retrying} />
      ) : null}
      <Groups
        groups={groups}
        open={result.status !== "answered"}
        deletedSourceIds={deletedSourceIds}
        onRetry={onRetry}
        retrying={retrying}
      />
    </div>
  );
}

type GroupsProps = {
  groups: ResultGroups;
  open: boolean;
  deletedSourceIds: ReadonlySet<string>;
  onRetry?: () => void;
  retrying: boolean;
};

function Groups({ groups, open, deletedSourceIds, onRetry, retrying }: Readonly<GroupsProps>) {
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
          <SourceResults sources={groups.errors} onRetry={onRetry} retrying={retrying} />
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

type SourceResultsProps = {
  sources: SourceSearchResult[];
  // Without it the sources have no retry button.
  onRetry?: () => void;
  retrying?: boolean;
};

function SourceResults({ sources, onRetry, retrying = false }: Readonly<SourceResultsProps>) {
  return (
    <ul className="flex flex-col gap-2">
      {sources.map((source) => (
        <li key={source.sourceId} className="flex items-center justify-between gap-2 text-sm">
          <span>
            <SourceTitle source={source} />
            <span className="text-muted-foreground block text-xs">
              {describeSourceResult(source)}
            </span>
          </span>
          {onRetry ? (
            <RetryIconButton
              onClick={onRetry}
              disabled={retrying}
              label={`${source.sourceName} erneut versuchen`}
            />
          ) : null}
        </li>
      ))}
    </ul>
  );
}

// A source with a hit opens in the viewer at the page of its best hit, the hits come best first.
// There is no quote to mark, the hit is only a place where the words were found. A source that was
// not searched has no file to show.
function SourceTitle({ source }: Readonly<{ source: SourceSearchResult }>) {
  const name = <span className="font-medium break-words">{source.sourceName}</span>;
  if (source.status !== "found") return name;

  const page = source.hits[0]?.pageNumber ?? FIRST_PAGE;
  return (
    <OpenInViewerButton
      request={{ sourceId: source.sourceId, name: source.sourceName, page, quote: null }}
    >
      {name}
    </OpenInViewerButton>
  );
}

function RetryButton({ onRetry, retrying }: Readonly<{ onRetry: () => void; retrying: boolean }>) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="min-h-11 self-start"
      aria-label="Erneut versuchen"
      disabled={retrying}
      onClick={onRetry}
    >
      {retrying ? "Wird erneut versucht …" : "Erneut versuchen"}
    </Button>
  );
}
