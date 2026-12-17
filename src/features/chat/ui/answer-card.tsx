"use client";

import { useOptionalViewer } from "@/shared/viewer/viewer-context";
import type { Answer } from "../application/answer-question";

// Everything from the model is rendered as plain text. There is no Markdown or HTML here, so an
// image or link in an answer stays visible text and nothing is loaded from outside.
type AnswerCardProps = {
  answer: Answer;
  // Sources that are gone. Their citations stay, struck through, with the name they had.
  deletedSourceIds?: ReadonlySet<string>;
};

const NO_DELETED_SOURCES: ReadonlySet<string> = new Set();

export function AnswerCard({
  answer,
  deletedSourceIds = NO_DELETED_SOURCES,
}: Readonly<AnswerCardProps>) {
  // Without a viewer, e.g. in a component test, a citation is plain text.
  const viewer = useOptionalViewer();

  return (
    <article className="border-line bg-card flex flex-col gap-3 rounded-lg border p-3">
      <p className="text-sm whitespace-pre-wrap">{answer.text}</p>
      <ul aria-label="Belege" className="flex flex-col gap-2">
        {answer.citations.map((citation) => {
          const deleted = deletedSourceIds.has(citation.sourceId);
          const label = (
            <span
              className={`text-muted-foreground font-medium break-words ${deleted ? "line-through" : ""}`}
            >
              {citation.sourceName}, Seite {citation.pageNumber}
              {deleted ? <span className="sr-only"> (Quelle gelöscht)</span> : null}
            </span>
          );
          const quote = <q className="break-words whitespace-pre-wrap">{citation.quote}</q>;

          return (
            <li
              key={`${citation.sourceId}:${citation.pageNumber}:${citation.quote}`}
              className="border-line border-l-2 pl-3 text-xs"
            >
              {deleted || !viewer ? (
                <div className="flex flex-col gap-1">
                  {label}
                  {quote}
                </div>
              ) : (
                <button
                  type="button"
                  className="focus-visible:ring-ring flex min-h-11 w-full flex-col gap-1 text-left focus-visible:ring-2 focus-visible:outline-none"
                  onClick={() =>
                    viewer.open({
                      sourceId: citation.sourceId,
                      name: citation.sourceName,
                      page: citation.pageNumber,
                      quote: citation.quote,
                    })
                  }
                >
                  {label}
                  {quote}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </article>
  );
}
