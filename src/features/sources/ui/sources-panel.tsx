import { formatMegabytes } from "@/shared/lib/megabytes";
import { Button } from "@/shared/ui/button";
import type { ConfirmDeleteState } from "@/shared/ui/confirm-delete-dialog";
import type { SourceSummary } from "../application/list-sources";
import type { SourceSizesResult } from "../application/source-sizes";
import type { StorageUsageResult } from "../application/storage-usage";
import { hasOpenSources } from "./source-display";
import { SourceCard } from "./source-card";
import { SourcesRefresher } from "./sources-refresher";
import { UploadSource, type UploadActionResult } from "./upload-source";

type SourcesPanelProps = {
  notebookId: string;
  sources: SourceSummary[];
  usage: StorageUsageResult;
  // Missing when the sizes could not be read, then no size is shown.
  sizes: SourceSizesResult;
  start: Parameters<typeof UploadSource>[0]["start"];
  complete: (sourceId: string) => Promise<UploadActionResult<object>>;
  retry: (sourceId: string) => Promise<UploadActionResult<object>>;
  remove: (sourceId: string) => Promise<ConfirmDeleteState>;
};

export function SourcesPanel({
  notebookId,
  sources,
  usage,
  sizes,
  start,
  complete,
  retry,
  remove,
}: Readonly<SourcesPanelProps>) {
  return (
    <div className="flex flex-col gap-3">
      <SourcesRefresher active={hasOpenSources(sources)} />
      {sources.length === 0 ? (
        <p className="text-muted-foreground text-sm">Noch keine Quellen.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {sources.map((source) => (
            <SourceCard
              key={source.id}
              source={source}
              sizeBytes={
                sizes.status === "ok" ? (sizes.bytesBySourceId[source.id] ?? 0) : undefined
              }
              retry={retry}
              remove={remove}
            />
          ))}
        </ul>
      )}
      {usage.status === "ok" && (
        <p className="text-muted-foreground text-xs">
          {formatMegabytes(usage.usedBytes)} MB von {formatMegabytes(usage.maxBytes)} MB belegt
        </p>
      )}
      <UploadSource notebookId={notebookId} start={start} complete={complete} />
      <Button variant="outline" disabled>
        + URL hinzufügen
      </Button>
    </div>
  );
}
