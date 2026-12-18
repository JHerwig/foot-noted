// `demo` is the button that creates the demo notebook, built by the page.
export function NotebookEmptyState({ demo }: Readonly<{ demo: React.ReactNode }>) {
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
      {demo}
    </section>
  );
}
