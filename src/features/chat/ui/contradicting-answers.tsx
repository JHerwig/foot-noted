import { TriangleAlert } from "lucide-react";
import { Accordion } from "@/shared/ui/accordion";
import type { Answer } from "../application/answer-question";
import { AnswerCard } from "./answer-card";
import { CONTRADICTION_WARNING } from "./search-messages";

// The warning comes first and covers every answer below it. None of them is a preferred one: the
// order is the model's, and the warning says that no answer is marked as correct (ADR 0002).
type ContradictingAnswersProps = {
  answers: Answer[];
  deletedSourceIds: ReadonlySet<string>;
};

export function ContradictingAnswers({
  answers,
  deletedSourceIds,
}: Readonly<ContradictingAnswersProps>) {
  return (
    <section aria-label="Widersprüchliche Antworten" className="flex flex-col gap-3">
      <p
        role="status"
        className="border-warn bg-warn-bg text-text flex items-start gap-2 rounded-lg border p-3 text-sm"
      >
        <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>{CONTRADICTION_WARNING}</span>
      </p>
      <Accordion title="Widersprüchliche Treffer" count={answers.length} tone="warning" defaultOpen>
        <div className="flex flex-col gap-3">
          {answers.map((answer) => (
            <AnswerCard key={answer.text} answer={answer} deletedSourceIds={deletedSourceIds} />
          ))}
        </div>
      </Accordion>
    </section>
  );
}
