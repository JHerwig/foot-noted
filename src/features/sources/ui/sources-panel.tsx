import { formatMegabytes } from "@/shared/lib/megabytes";
import type { ConfirmDeleteState } from "@/shared/ui/confirm-delete-dialog";
import { DisabledButton } from "@/shared/ui/disabled-button";
import type { SourceSummary } from "../application/list-sources";
import type { SourceSizesResult } from "../application/source-sizes";
import type { StorageUsageResult } from "../application/storage-usage";
import { hasOpenSources } from "./source-display";
import { groupSources, viewableSources } from "./source-groups";
import { SourceCard } from "./source-card";
import { SourcesRefresher } from "./sources-refresher";
import { UploadSource, type UploadActionResult } from "./upload-source";

const URL_PREVIEW_HINT = "Vorschau: URLs als Quelle sind noch nicht verfügbar.";
const MARKDOWN_PREVIEW_HINT = "Vorschau: Markdown-Dateien als Quelle sind noch nicht verfügbar.";

export type SourcesMode = "edit" | "view";

type SourcesPanelProps = {
  notebookId: string;
  sources: SourceSummary[];
  mode: SourcesMode;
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
  mode,
  usage,
  sizes,
  start,
  complete,
  retry,
  remove,
}: Readonly<SourcesPanelProps>) {
  const editable = mode === "edit";

  function renderList(list: SourceSummary[], label?: string) {
    return (
      <section aria-label={label} className="flex flex-col gap-2">
        {label ? <h3 className="text-muted-foreground text-sm font-medium">{label}</h3> : null}
        <ul className="flex flex-col gap-2">
          {list.map((source) => (
            <SourceCard
              key={source.id}
              source={source}
              sizeBytes={
                sizes.status === "ok" ? (sizes.bytesBySourceId[source.id] ?? 0) : undefined
              }
              editable={editable}
              retry={retry}
              remove={remove}
            />
          ))}
        </ul>
      </section>
    );
  }

  function renderSources() {
    if (sources.length === 0) {
      return <p className="text-muted-foreground text-sm">Noch keine Quellen.</p>;
    }
    if (!editable) {
      const viewable = viewableSources(sources);
      if (viewable.length === 0) {
        return <p className="text-muted-foreground text-sm">Keine fehlerfreien Quellen.</p>;
      }
      return renderList(viewable);
    }
    const groups = groupSources(sources);
    return (
      <>
        {groups.ready.length > 0 ? renderList(groups.ready, "Bereit") : null}
        {groups.failed.length > 0 ? renderList(groups.failed, "Fehlerhaft") : null}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <SourcesRefresher active={hasOpenSources(sources)} />
      {renderSources()}
      {usage.status === "ok" && (
        <p className="text-muted-foreground text-xs">
          {formatMegabytes(usage.usedBytes)} MB von {formatMegabytes(usage.maxBytes)} MB belegt
        </p>
      )}
      {editable ? (
        <>
          <UploadSource notebookId={notebookId} start={start} complete={complete} />
          <DisabledButton reason={URL_PREVIEW_HINT}>+ URL hinzufügen</DisabledButton>
          <DisabledButton reason={MARKDOWN_PREVIEW_HINT}>+ Markdown hinzufügen</DisabledButton>
        </>
      ) : null}
    </div>
  );
}
