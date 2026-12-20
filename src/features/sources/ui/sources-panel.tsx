import { formatMegabytes } from "@/shared/lib/megabytes";
import { Button } from "@/shared/ui/button";
import type { SourceSummary } from "../application/list-sources";
import type { SourceSizesResult } from "../application/source-sizes";
import type { StorageUsageResult } from "../application/storage-usage";
import { SourceStatusBadge } from "./source-status-badge";
import { UploadSource, type UploadActionResult } from "./upload-source";

type SourcesPanelProps = {
  notebookId: string;
  sources: SourceSummary[];
  usage: StorageUsageResult;
  // Missing when the sizes could not be read, then no size is shown.
  sizes: SourceSizesResult;
  start: Parameters<typeof UploadSource>[0]["start"];
  complete: (sourceId: string) => Promise<UploadActionResult<object>>;
};

export function SourcesPanel({
  notebookId,
  sources,
  usage,
  sizes,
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
              <span className="text-muted-foreground text-xs">
                <SourceStatusBadge status={source.status} />
                {sizes.status === "ok" &&
                  ` · ${formatMegabytes(sizes.bytesBySourceId[source.id] ?? 0)} MB`}
              </span>
            </li>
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
