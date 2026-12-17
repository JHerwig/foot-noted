"use client";

import { useId, useState } from "react";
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
import { Outcome, Progress } from "./chat-outcome";

type ChatPanelProps = {
  // The sources get an indicator each while the question runs.
  sources: { id: string; name: string }[];
  initialExchanges: Exchange[];
  ask: (question: string) => Promise<AskOutcome>;
  clear: () => Promise<ConfirmDeleteState>;
  retry: (exchangeId: string) => Promise<RetryResult>;
  // The button to choose the agent, built on the server. Shown below the field.
  agentPicker?: React.ReactNode;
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
  agentPicker,
}: Readonly<ChatPanelProps>) {
  const questionId = useId();
  const formId = useId();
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
    try {
      const { result, exchangeId } = await ask(asked);
      if (exchangeId !== null && isStorable(result)) {
        setExchanges((current) => [...current, { id: exchangeId, question: asked, result }]);
        setQuestion("");
      } else {
        setTransient({ question: asked, result });
      }
    } catch {
      setError(ASK_FAILED);
    } finally {
      setAsking(null);
    }
  }

  async function retryExchange(exchangeId: string) {
    setRetryingId(exchangeId);
    setRetryError(null);
    try {
      const outcome = await retry(exchangeId);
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
                result={exchange.result}
                deletedSourceIds={deletedSourceIds}
                onRetry={() => void retryExchange(exchange.id)}
                retrying={retryingId === exchange.id}
              />
            </li>
          ))}
          {transient ? (
            <li className="flex flex-col gap-3">
              <Question text={transient.question} />
              <Outcome result={transient.result} deletedSourceIds={deletedSourceIds} />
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
        <form id={formId} onSubmit={submit} aria-label="Frage stellen">
          <label htmlFor={questionId} className="sr-only">
            Frage
          </label>
          <textarea
            id={questionId}
            rows={1}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Frage zu deinen Quellen"
            className="border-input bg-card min-h-11 w-full resize-none rounded-lg border px-3 py-2"
          />
        </form>
        {/* Outside of the form: dialogs of the picker contain forms of their own, and React events
            bubble from a portal through the tree. */}
        <div className="flex items-center justify-between gap-2">
          <div>{agentPicker}</div>
          <Button type="submit" form={formId} className="min-h-11" disabled={asking !== null || hasNoSources}>
            Fragen
          </Button>
        </div>
      </div>
    </>
  );
}

function Question({ text }: Readonly<{ text: string }>) {
  return (
    <p className="bg-soft self-end rounded-lg px-3 py-2 text-sm whitespace-pre-wrap">{text}</p>
  );
}
