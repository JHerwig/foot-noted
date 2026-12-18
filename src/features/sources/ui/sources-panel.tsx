import { Button } from "@/shared/ui/button";
import type { SourceSummary } from "../application/list-sources";
import { statusLabel } from "./source-status";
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
      {sources.length === 0 ? (
        <p className="text-muted-foreground text-sm">Noch keine Quellen.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {sources.map((source) => (
            <li
              key={source.id}
              className="border-line bg-card flex flex-col gap-1 rounded-lg border p-3"
            >
              <span className="font-medium break-words">{source.name}</span>
              <span className="text-muted-foreground text-xs">{statusLabel(source.status)}</span>
            </li>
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
