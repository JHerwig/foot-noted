import type { ConfirmDeleteState } from "@/shared/ui/confirm-delete-dialog";
import type { SourceSummary } from "../application/list-sources";
import { DeleteSourceDialog } from "./delete-source-dialog";
import {
  dateDisplay,
  failureMessage,
  formatPageCount,
  unreadablePagesMessage,
} from "./source-display";
import { OpenSourceButton } from "./open-source-button";
import { SourceDate } from "./source-date";
import { statusLabel } from "./source-status";

type SourceCardProps = {
  source: SourceSummary;
  remove: (sourceId: string) => Promise<ConfirmDeleteState>;
};

export function SourceCard({ source, remove }: Readonly<SourceCardProps>) {
  const pages = formatPageCount(source.pageCount);
  const date = dateDisplay(source);
  const unreadable = unreadablePagesMessage(source.unreadablePages);

  return (
    <li className="border-line bg-card flex flex-col gap-1 rounded-lg border p-3">
      <div className="flex items-start justify-between gap-2">
        <OpenSourceButton
          sourceId={source.id}
          name={source.name}
          openable={source.status === "ready"}
        />
        <DeleteSourceDialog sourceId={source.id} name={source.name} remove={remove} />
      </div>
      <span className="text-muted-foreground flex flex-wrap items-center gap-x-3 text-xs">
        <span>{statusLabel(source.status)}</span>
        {pages ? <span>{pages}</span> : null}
        {date ? <SourceDate text={date.text} explanation={date.explanation} /> : null}
      </span>
      {source.status === "failed" ? (
        <p className="text-destructive text-xs">{failureMessage(source.failureReason)}</p>
      ) : null}
      {source.status === "ready" && unreadable ? (
        <p className="text-muted-foreground text-xs">{unreadable}</p>
      ) : null}
    </li>
  );
}
