import type { Answer } from "../application/answer-question";

// Everything from the model is rendered as plain text. There is no Markdown or HTML here, so an
// image or link in an answer stays visible text and nothing is loaded from outside.
export function AnswerCard({ answer }: Readonly<{ answer: Answer }>) {
  return (
    <article className="border-line bg-card flex flex-col gap-3 rounded-lg border p-3">
      <p className="text-sm whitespace-pre-wrap">{answer.text}</p>
      <ul aria-label="Belege" className="flex flex-col gap-2">
        {answer.citations.map((citation) => (
          <li
            key={`${citation.sourceId}:${citation.pageNumber}:${citation.quote}`}
            className="border-line flex flex-col gap-1 border-l-2 pl-3 text-xs"
          >
            <span className="text-muted-foreground font-medium break-words">
              {citation.sourceName}, Seite {citation.pageNumber}
            </span>
            <q className="break-words whitespace-pre-wrap">{citation.quote}</q>
          </li>
        ))}
      </ul>
    </article>
  );
}
