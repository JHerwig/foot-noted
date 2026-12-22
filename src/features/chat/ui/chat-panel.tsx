"use client";

import { Send } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button } from "@/shared/ui/button";
import { ConfirmDeleteDialog, type ConfirmDeleteState } from "@/shared/ui/confirm-delete-dialog";
import { FormMessage } from "@/shared/ui/form-parts";
import type { AnswerQuestionResult } from "../application/answer-question";
import {
  isStorable,
  type AskOutcome,
  type Exchange,
  type RetryResult,
} from "../application/history";
import { AccessSelect, type AccessChoice } from "./access-select";
import { Outcome, Progress } from "./chat-outcome";

export type { AccessChoice };

type ChatPanelProps = {
  // The sources get an indicator each while the question runs.
  sources: { id: string; name: string }[];
  initialExchanges: Exchange[];
  ask: (question: string) => Promise<AskOutcome>;
  clear: () => Promise<ConfirmDeleteState>;
  // `switchAccess`: ask with the next access instead of the one that failed.
  retry: (exchangeId: string, switchAccess?: boolean) => Promise<RetryResult>;
  // Whether the user has another access to switch to after a failure of their own key.
  canSwitchAccess?: boolean;
  // The dropdown below the question field. Without it the panel has none.
  accessChoice?: AccessChoice;
  // How the accesses are called, to name the one that answered.
  providerNames?: Readonly<Record<string, string>>;
};

const RETRY_FAILED =
  "Der erneute Versuch hat nicht geklappt. Bitte versuche es in einem Moment noch einmal.";
const ASK_FAILED =
  "Die Frage konnte gerade nicht gestellt werden. Bitte versuche es in einem Moment erneut.";

// A refusal such as an empty question is shown once and not kept in the history.
type Transient = { question: string; result: AnswerQuestionResult };

export function ChatPanel({
  sources,
  initialExchanges,
  ask,
  clear,
  retry,
  canSwitchAccess = false,
  accessChoice,
  providerNames,
}: Readonly<ChatPanelProps>) {
  const questionId = useId();
  const questionField = useRef<HTMLTextAreaElement>(null);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState<string | null>(null);
  const [exchanges, setExchanges] = useState(initialExchanges);
  const [transient, setTransient] = useState<Transient | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [retryError, setRetryError] = useState<string | null>(null);
  const hasNoSources = sources.length === 0;
  const existingSourceIds = new Set(sources.map((source) => source.id));
  const deletedSourceIds = new Set(
    exchanges
      .flatMap((exchange) => (exchange.result.status === "answered" ? exchange.result.answers : []))
      .flatMap((answer) => answer.citations.map((citation) => citation.sourceId))
      .filter((id) => !existingSourceIds.has(id)),
  );

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const asked = question.trim();
    if (asking || hasNoSources || asked === "") return;
    setAsking(asked);
    setError(null);
    setTransient(null);
    // The question counts as accepted once it is sent. The text comes back if that fails, unless
    // the user has typed something new in the meantime.
    setQuestion("");
    questionField.current?.focus();
    const restoreQuestion = () => setQuestion((current) => (current === "" ? asked : current));
    try {
      const { result, exchangeId } = await ask(asked);
      if (exchangeId !== null && isStorable(result)) {
        setExchanges((current) => [...current, { id: exchangeId, question: asked, result }]);
      } else {
        setTransient({ question: asked, result });
        restoreQuestion();
      }
    } catch {
      setError(ASK_FAILED);
      restoreQuestion();
    } finally {
      setAsking(null);
    }
  }

  // Enter asks, Shift+Enter breaks the line. While an IME composes, Enter confirms the candidate.
  function askOnEnter(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  async function retryExchange(exchangeId: string, switchAccess?: boolean) {
    setRetryingId(exchangeId);
    setRetryError(null);
    try {
      const outcome = await retry(exchangeId, switchAccess);
      if (outcome.status === "retried" && isStorable(outcome.result)) {
        const { result } = outcome;
        setExchanges((current) =>
          current.map((exchange) =>
            exchange.id === exchangeId ? { ...exchange, result } : exchange,
          ),
        );
      } else {
        setRetryError(RETRY_FAILED);
      }
    } catch {
      setRetryError(RETRY_FAILED);
    } finally {
      setRetryingId(null);
    }
  }

  async function clearHistory(): Promise<ConfirmDeleteState> {
    const state = await clear();
    if (state.done) {
      setExchanges([]);
      setTransient(null);
    }
    return state;
  }

  return (
    <>
      <div className="border-line flex items-center justify-between gap-2 border-b px-4 py-1">
        <h2 className="text-muted-foreground text-sm">Verlauf</h2>
        {exchanges.length > 0 ? (
          <ConfirmDeleteDialog
            triggerLabel="Verlauf löschen"
            title="Verlauf löschen?"
            description="Alle Fragen und Antworten dieses Notebooks werden gelöscht. Die Quellen bleiben erhalten."
            confirmLabel="Verlauf löschen"
            action={clearHistory}
          />
        ) : null}
      </div>

      <div className="flex-1 overflow-y-auto p-4" aria-live="polite">
        <ol className="flex flex-col gap-6">
          {exchanges.map((exchange) => (
            <li key={exchange.id} className="flex flex-col gap-3">
              <Question text={exchange.question} />
              <Outcome
                question={exchange.question}
                result={exchange.result}
                deletedSourceIds={deletedSourceIds}
                providerNames={providerNames}
                onRetry={() => void retryExchange(exchange.id)}
                manualAccess={
                  accessChoice !== undefined &&
                  accessChoice.selected !== accessChoice.options[0]?.value
                }
                onSwitchAccess={
                  canSwitchAccess ? () => void retryExchange(exchange.id, true) : undefined
                }
                retrying={retryingId === exchange.id}
              />
            </li>
          ))}
          {transient ? (
            <li className="flex flex-col gap-3">
              <Question text={transient.question} />
              <Outcome
                question={transient.question}
                result={transient.result}
                deletedSourceIds={deletedSourceIds}
                providerNames={providerNames}
              />
            </li>
          ) : null}
          {asking ? (
            <li className="flex flex-col gap-3">
              <Question text={asking} />
              <Progress sources={sources} />
            </li>
          ) : null}
        </ol>
        {error ? <FormMessage>{error}</FormMessage> : null}
        {retryError ? <FormMessage>{retryError}</FormMessage> : null}
        {exchanges.length === 0 && !transient && !asking && !error ? (
          <p className="text-muted-foreground text-sm">
            {hasNoSources
              ? "Lade ein PDF hoch, dann kannst du Fragen dazu stellen."
              : "Stelle eine Frage zu deinen Quellen."}
          </p>
        ) : null}
      </div>

      <div className="border-line flex flex-col gap-2 border-t p-2">
        <form onSubmit={submit} className="flex gap-2" aria-label="Frage stellen">
          <label htmlFor={questionId} className="sr-only">
            Frage
          </label>
          <textarea
            id={questionId}
            ref={questionField}
            rows={1}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={askOnEnter}
            placeholder="Frage zu deinen Quellen"
            className="border-input bg-card min-h-11 flex-1 resize-none rounded-lg border px-3 py-2"
          />
          <Button type="submit" disabled={asking !== null || hasNoSources}>
            <Send aria-hidden />
            Fragen
          </Button>
        </form>
        {accessChoice ? <AccessSelect {...accessChoice} /> : null}
      </div>
    </>
  );
}

function Question({ text }: Readonly<{ text: string }>) {
  return (
    <p className="bg-soft self-end rounded-lg px-3 py-2 text-sm whitespace-pre-wrap">{text}</p>
  );
}
