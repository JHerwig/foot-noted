"use client";

import { Loader2 } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/shared/ui/button";
import { Accordion } from "@/shared/ui/accordion";
import { RetryIconButton } from "@/shared/ui/retry-icon-button";
import { FormMessage } from "@/shared/ui/form-parts";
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

type ChatPanelProps = {
  // The sources get an indicator each while the question runs.
  sources: { id: string; name: string }[];
  ask: (question: string) => Promise<AnswerQuestionResult>;
};

const noRetryYet = () => undefined;

const ASK_FAILED =
  "Die Frage konnte gerade nicht gestellt werden. Bitte versuche es in einem Moment erneut.";

export function ChatPanel({ sources, ask }: Readonly<ChatPanelProps>) {
  const questionId = useId();
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<AnswerQuestionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hasNoSources = sources.length === 0;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending || hasNoSources || question.trim() === "") return;
    setPending(true);
    setError(null);
    setResult(null);
    try {
      setResult(await ask(question));
    } catch {
      setError(ASK_FAILED);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="flex-1 overflow-y-auto p-4" aria-live="polite">
        {pending ? <Progress sources={sources} /> : null}
        {!pending && result ? <Outcome result={result} /> : null}
        {!pending && error ? <FormMessage>{error}</FormMessage> : null}
        {!pending && !result && !error ? (
          <p className="text-muted-foreground text-sm">
            {hasNoSources
              ? "Lade ein PDF hoch, dann kannst du Fragen dazu stellen."
              : "Stelle eine Frage zu deinen Quellen."}
          </p>
        ) : null}
      </div>

      <form
        onSubmit={submit}
        className="border-line flex gap-2 border-t p-2"
        aria-label="Frage stellen"
      >
        <label htmlFor={questionId} className="sr-only">
          Frage
        </label>
        <textarea
          id={questionId}
          rows={1}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Frage zu deinen Quellen"
          className="border-input bg-card min-h-11 flex-1 resize-none rounded-lg border px-3 py-2"
        />
        <Button type="submit" disabled={pending || hasNoSources}>
          Fragen
        </Button>
      </form>
    </>
  );
}

function Progress({ sources }: Readonly<{ sources: { id: string; name: string }[] }>) {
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

function Outcome({ result }: Readonly<{ result: AnswerQuestionResult }>) {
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
      <Groups groups={groups} open={result.status !== "answered"} />
    </div>
  );
}

function Groups({ groups, open }: Readonly<{ groups: ResultGroups; open: boolean }>) {
  return (
    <>
      {groups.successful.length > 0 ? (
        <Accordion
          title="Erfolgreiche Treffer"
          count={groups.successful.length}
          tone="success"
          defaultOpen
        >
          <Answers answers={groups.successful} />
        </Accordion>
      ) : null}
      {groups.contradicting.length > 0 ? (
        <ContradictingAnswers answers={groups.contradicting} />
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

function Answers({ answers }: Readonly<{ answers: Answer[] }>) {
  return (
    <div className="flex flex-col gap-3">
      {answers.map((answer) => (
        <AnswerCard key={answer.text} answer={answer} />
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
