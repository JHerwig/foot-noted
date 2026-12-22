import { Loader2 } from "lucide-react";
import Link from "next/link";
import { ROUTES } from "@/shared/config/routes";
import { Accordion } from "@/shared/ui/accordion";
import { FormMessage } from "@/shared/ui/form-parts";
import { RetryIconButton } from "@/shared/ui/retry-icon-button";
import { OpenInViewerButton } from "@/shared/viewer/open-in-viewer-button";
import type { Answer, AnswerQuestionResult, ProviderFailure } from "../application/answer-question";
import type { SourceSearchResult } from "../application/search-notebook";
import { isSameQuestion } from "../domain/same-question";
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

// In the warning box the button has a neutral background and an icon in the warning color, so that it stands out from the message.
const RETRY_IN_MESSAGE = {
  className: "border-border bg-card text-warn shadow-sm hover:bg-secondary",
};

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
  // The question as asked, to show the understood one only where it differs.
  question: string;
  result: AnswerQuestionResult;
  // Asks the question again. Without it, nothing offers a retry (e.g. for a one-time message).
  onRetry?: () => void;
  // Asks again with the next access. Offered only where the failure is the fault of the own key.
  onSwitchAccess?: () => void;
  // The user picked an access by hand: any failure offers the next access, not only a refused key.
  manualAccess?: boolean;
  retrying?: boolean;
  // Sources that are gone: their citations stay, struck through.
  deletedSourceIds: ReadonlySet<string>;
  // How the accesses are called, to name the one that answered.
  providerNames?: Readonly<Record<string, string>>;
};

export function Outcome({
  question,
  result,
  deletedSourceIds,
  providerNames = {},
  onRetry,
  onSwitchAccess,
  manualAccess = false,
  retrying = false,
}: Readonly<OutcomeProps>) {
  if (result.status === "no-access") {
    return (
      <FormMessage>
        {refusalMessage(result.status)}{" "}
        <Link href={ROUTES.profile} className="underline">
          Im Profil Claude-Key hinterlegen oder Zugang aktivieren
        </Link>
      </FormMessage>
    );
  }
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
      {result.status !== "provider-error" && result.provider ? (
        <p className="text-muted-foreground text-xs break-words">
          Antwort von: {providerNames[result.provider] ?? result.provider}
        </p>
      ) : null}
      {isSameQuestion(question, result.understood) ? null : (
        <p className="text-sm">
          <span className="text-muted-foreground">Gesucht nach: </span>
          {result.understood}
        </p>
      )}
      {result.rewritten ? null : (
        <p className="text-muted-foreground text-xs">{NOT_REWRITTEN_NOTICE}</p>
      )}
      {result.status === "no-answer" ? (
        <FormMessage>{noAnswerMessage(result.reason)}</FormMessage>
      ) : null}
      {result.status === "provider-error" ? (
        <FormMessage
          action={providerErrorAction(result.reason, {
            onRetry,
            onSwitchAccess,
            manualAccess,
            retrying,
          })}
        >
          {providerErrorMessage(result.reason)}
        </FormMessage>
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

// An own key without balance or refused stays so on a plain retry, so there the button asks with
// the next access instead. After a pick by hand every failure offers it, there is no switch by
// itself.
const OWN_KEY_FAILURES: ProviderFailure[] = ["no-credit", "invalid-key"];
const SWITCH_ACCESS_LABEL = "Mit dem nächsten Zugang erneut versuchen";

function providerErrorAction(
  reason: ProviderFailure,
  {
    onRetry,
    onSwitchAccess,
    manualAccess,
    retrying,
  }: Pick<OutcomeProps, "onRetry" | "onSwitchAccess" | "manualAccess" | "retrying">,
) {
  const ownKeyFailed = OWN_KEY_FAILURES.includes(reason);
  const disabled = retrying ?? false;
  const retry =
    onRetry && !ownKeyFailed ? (
      <RetryIconButton {...RETRY_IN_MESSAGE} onClick={onRetry} disabled={disabled} />
    ) : null;
  const next =
    onSwitchAccess && (ownKeyFailed || manualAccess) ? (
      <RetryIconButton
        {...RETRY_IN_MESSAGE}
        label={SWITCH_ACCESS_LABEL}
        onClick={onSwitchAccess}
        disabled={disabled}
      />
    ) : null;
  return retry || next ? (
    <span className="flex gap-2">
      {retry}
      {next}
    </span>
  ) : undefined;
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
