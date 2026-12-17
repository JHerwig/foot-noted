import { DisabledButton } from "@/shared/ui/disabled-button";
import type { ConfirmDeleteState } from "@/shared/ui/confirm-delete-dialog";
import type { SourceSummary } from "../application/list-sources";
import { hasOpenSources } from "./source-display";
import { SourceCard } from "./source-card";
import { SourcesRefresher } from "./sources-refresher";
import { UploadSource, type UploadActionResult } from "./upload-source";

const URL_PREVIEW_REASON = "Vorschau: URLs als Quelle sind noch nicht verfügbar.";

type SourcesPanelProps = {
  notebookId: string;
  sources: SourceSummary[];
  start: Parameters<typeof UploadSource>[0]["start"];
  complete: (sourceId: string) => Promise<UploadActionResult<object>>;
  remove: (sourceId: string) => Promise<ConfirmDeleteState>;
};

export function SourcesPanel({
  notebookId,
  sources,
  start,
  complete,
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
            <SourceCard key={source.id} source={source} remove={remove} />
          ))}
        </ul>
      )}
      <UploadSource notebookId={notebookId} start={start} complete={complete} />
      <DisabledButton reason={URL_PREVIEW_REASON}>+ URL hinzufügen</DisabledButton>
    </div>
  );
}
