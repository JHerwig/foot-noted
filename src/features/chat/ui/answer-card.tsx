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
  return (
    <article className="border-line bg-card flex flex-col gap-3 rounded-lg border p-3">
      <p className="text-sm whitespace-pre-wrap">{answer.text}</p>
      <ul aria-label="Belege" className="flex flex-col gap-2">
        {answer.citations.map((citation) => (
          <li
            key={`${citation.sourceId}:${citation.pageNumber}:${citation.quote}`}
            className="border-line flex flex-col gap-1 border-l-2 pl-3 text-xs"
          >
            <span
              className={`text-muted-foreground font-medium break-words ${deletedSourceIds.has(citation.sourceId) ? "line-through" : ""}`}
            >
              {citation.sourceName}, Seite {citation.pageNumber}
              {deletedSourceIds.has(citation.sourceId) ? (
                <span className="sr-only"> (Quelle gelöscht)</span>
              ) : null}
            </span>
            <q className="break-words whitespace-pre-wrap">{citation.quote}</q>
          </li>
        ))}
      </ul>
    </article>
  );
}
