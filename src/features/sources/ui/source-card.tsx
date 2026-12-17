import { Fragment, type ReactNode } from "react";
import { formatMegabytes } from "@/shared/lib/megabytes";
import type { ConfirmDeleteState } from "@/shared/ui/confirm-delete-dialog";
import type { SourceSummary } from "../application/list-sources";
import { isRetryable } from "../domain/failure-reason";
import type { UploadActionResult } from "./upload-source";
import { DeleteSourceDialog } from "./delete-source-dialog";
import { dateDisplay, formatPageCount } from "./source-display";
import { SourceDate } from "./source-date";
import { isIncomplete, showsStatusBadge } from "./source-status";
import { RetrySourceButton } from "./retry-source-button";
import { OpenSourceButton } from "./open-source-button";
import { SourceStatusBadge } from "./source-status-badge";

type SourceCardProps = {
  source: SourceSummary;
  // Missing when the sizes could not be read, then no size is shown.
  sizeBytes?: number;
  // The view mode shows the card without delete and retry.
  editable: boolean;
  retry: (sourceId: string) => Promise<UploadActionResult<object>>;
  remove: (sourceId: string) => Promise<ConfirmDeleteState>;
};

type DetailItem = { key: string; node: ReactNode };

export function SourceCard({
  source,
  sizeBytes,
  editable,
  retry,
  remove,
}: Readonly<SourceCardProps>) {
  const pages = formatPageCount(source.pageCount);
  const date = dateDisplay(source);

  // Only what exists is shown, and a dot separates the neighbours.
  const details: DetailItem[] = [];
  if (showsStatusBadge(source.status) || isIncomplete(source.status, source.unreadablePages)) {
    details.push({
      key: "status",
      node: (
        <span className="inline-flex items-center gap-3">
          <SourceStatusBadge
            status={source.status}
            failureReason={source.failureReason}
            unreadablePages={source.unreadablePages}
          />
          {editable && source.status === "failed" && isRetryable(source.failureReason) ? (
            <RetrySourceButton sourceId={source.id} retry={retry} />
          ) : null}
        </span>
      ),
    });
  }
  if (date) {
    details.push({
      key: "date",
      node: <SourceDate text={date.text} explanation={date.explanation} />,
    });
  }
  if (sizeBytes !== undefined) {
    details.push({ key: "size", node: <span>{formatMegabytes(sizeBytes)} MB</span> });
  }
  if (pages) details.push({ key: "pages", node: <span>{pages}</span> });

  return (
    <li className="border-line bg-card flex flex-col gap-1 rounded-lg border p-3">
      <div className="flex items-start justify-between gap-2">
        <OpenSourceButton
          sourceId={source.id}
          name={source.name}
          openable={source.status === "ready"}
        />
        {editable ? (
          <DeleteSourceDialog sourceId={source.id} name={source.name} remove={remove} />
        ) : null}
      </div>
      <span className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-xs">
        {details.map((item, index) => (
          <Fragment key={item.key}>
            {index > 0 ? <span aria-hidden>·</span> : null}
            {item.node}
          </Fragment>
        ))}
      </span>
    </li>
  );
}
