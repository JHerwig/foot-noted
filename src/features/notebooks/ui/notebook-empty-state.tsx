type NotebookEmptyStateProps = {
  // The card that offers the demo notebook, when there is one for this user.
  demoCard?: React.ReactNode;
};

export function NotebookEmptyState({ demoCard }: Readonly<NotebookEmptyStateProps>) {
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
      {demoCard && <div className="w-full max-w-90">{demoCard}</div>}
    </section>
  );
}
