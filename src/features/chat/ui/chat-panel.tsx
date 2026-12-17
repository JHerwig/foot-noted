"use client";

import { Loader2 } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/shared/ui/button";
import { Accordion } from "@/shared/ui/accordion";
import { FormMessage } from "@/shared/ui/form-parts";
import type { Answer, AnswerQuestionResult } from "../application/answer-question";
import type { SourceSearchResult } from "../application/search-notebook";
import { AnswerCard } from "./answer-card";
import { ContradictingAnswers } from "./contradicting-answers";
import { groupSearchResults, hasSearchGroups, type Contradiction } from "./search-groups";
import {
  NOT_REWRITTEN_NOTICE,
  NO_ANSWER_MESSAGE,
  describeSourceResult,
  providerErrorMessage,
  refusalMessage,
} from "./search-messages";

type ChatPanelProps = {
  // The sources get an indicator each while the question runs.
  sources: { id: string; name: string }[];
  ask: (question: string) => Promise<AnswerQuestionResult>;
};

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
  const groups = groupSearchResults(result.sources);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        <span className="text-muted-foreground">Gesucht nach: </span>
        {result.understood}
      </p>
      {result.rewritten ? null : (
        <p className="text-muted-foreground text-xs">{NOT_REWRITTEN_NOTICE}</p>
      )}
      {result.status === "answered" ? <Answers answers={result.answers} /> : null}
      {result.status === "no-answer" ? <FormMessage>{NO_ANSWER_MESSAGE}</FormMessage> : null}
      {result.status === "provider-error" ? (
        <FormMessage>{providerErrorMessage(result.reason)}</FormMessage>
      ) : null}
      {hasSearchGroups(groups) || result.status === "no-answer" ? null : (
        <p className="text-muted-foreground text-sm">
          In keiner Quelle wurde eine passende Stelle gefunden.
        </p>
      )}
      {groups.hits.length > 0 ? (
        <Accordion title="Erfolgreiche Treffer" count={groups.hits.length} defaultOpen>
          <SourceResults sources={groups.hits} />
        </Accordion>
      ) : null}
      {groups.contradictions.length > 0 ? (
        <Accordion title="Widersprüche" count={groups.contradictions.length} defaultOpen>
          <Contradictions contradictions={groups.contradictions} />
        </Accordion>
      ) : null}
      {groups.errors.length > 0 ? (
        <Accordion title="Fehler" count={groups.errors.length}>
          <SourceResults sources={groups.errors} />
        </Accordion>
      ) : null}
    </div>
  );
}

function Answers({ answers }: Readonly<{ answers: Answer[] }>) {
  const [first, ...others] = answers;
  return (
    <>
      {first ? <AnswerCard answer={first} /> : null}
      <ContradictingAnswers answers={others} />
    </>
  );
}

function SourceResults({ sources }: Readonly<{ sources: SourceSearchResult[] }>) {
  return (
    <ul className="flex flex-col gap-2">
      {sources.map((source) => (
        <li key={source.sourceId} className="text-sm">
          <span className="font-medium break-words">{source.sourceName}</span>
          <span className="text-muted-foreground block text-xs">
            {describeSourceResult(source)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Contradictions({ contradictions }: Readonly<{ contradictions: Contradiction[] }>) {
  return (
    <ul className="flex flex-col gap-2">
      {contradictions.map((contradiction) => (
        <li key={contradiction.id} className="text-sm">
          <span className="break-words">{contradiction.statement}</span>
          <span className="text-muted-foreground block text-xs">
            {contradiction.sourceNames.join(", ")}
          </span>
        </li>
      ))}
    </ul>
  );
}
