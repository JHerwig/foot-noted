import { Button } from "@/shared/ui/button";
import type { SourceSummary } from "../application/list-sources";
import { hasOpenSources } from "./source-display";
import { SourceCard } from "./source-card";
import { SourcesRefresher } from "./sources-refresher";
import { UploadSource, type UploadActionResult } from "./upload-source";

type SourcesPanelProps = {
  notebookId: string;
  sources: SourceSummary[];
  start: Parameters<typeof UploadSource>[0]["start"];
  complete: (sourceId: string) => Promise<UploadActionResult<object>>;
};

export function SourcesPanel({
  notebookId,
  sources,
  start,
  complete,
}: Readonly<SourcesPanelProps>) {
  return (
    <div className="flex flex-col gap-3">
      <SourcesRefresher active={hasOpenSources(sources)} />
      {sources.length === 0 ? (
        <p className="text-muted-foreground text-sm">Noch keine Quellen.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {sources.map((source) => (
            <SourceCard key={source.id} source={source} />
          ))}
        </ul>
      )}
      <UploadSource notebookId={notebookId} start={start} complete={complete} />
      <Button variant="outline" disabled>
        + URL hinzufügen
      </Button>
    </div>
  );
}
