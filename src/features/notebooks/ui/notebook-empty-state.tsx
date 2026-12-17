import { DisabledButton } from "@/shared/ui/disabled-button";

const DEMO_NOT_AVAILABLE = "Das Demo-Notebook kommt in einer späteren Version.";

export function NotebookEmptyState() {
  return (
    <section
      aria-labelledby="notebooks-empty-title"
      className="flex max-w-md flex-col items-start gap-3"
    >
      <h2 id="notebooks-empty-title" className="text-lg font-medium">
        Noch keine Notebooks
      </h2>
      <p className="text-muted-foreground text-sm">
        In einem Notebook sammelst du PDFs und stellst Fragen dazu. Jede Antwort zeigt, aus welcher
        Quelle und Seite sie stammt. Lege dein erstes Notebook an.
      </p>
      <DisabledButton reason={DEMO_NOT_AVAILABLE}>Demo Notebook anlegen</DisabledButton>
    </section>
  );
}
