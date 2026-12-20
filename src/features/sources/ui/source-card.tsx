import { formatMegabytes } from "@/shared/lib/megabytes";
import type { SourceSummary } from "../application/list-sources";
import { dateDisplay, formatPageCount } from "./source-display";
import { SourceDate } from "./source-date";
import { showsStatusBadge } from "./source-status";
import { SourceStatusBadge } from "./source-status-badge";

type SourceCardProps = {
  source: SourceSummary;
  // Missing when the sizes could not be read, then no size is shown.
  sizeBytes?: number;
};

export function SourceCard({ source, sizeBytes }: Readonly<SourceCardProps>) {
  const pages = formatPageCount(source.pageCount);
  const date = dateDisplay(source);

  return (
    <li className="border-line bg-card flex flex-col gap-1 rounded-lg border p-3">
      <span className="font-medium break-words">{source.name}</span>
      <span className="text-muted-foreground flex flex-wrap items-center gap-x-3 text-xs">
        <span>
          <SourceStatusBadge status={source.status} failureReason={source.failureReason} />
          {sizeBytes !== undefined &&
            `${showsStatusBadge(source.status) ? " · " : ""}${formatMegabytes(sizeBytes)} MB`}
        </span>
        {pages ? <span>{pages}</span> : null}
        {date ? <SourceDate text={date.text} explanation={date.explanation} /> : null}
      </span>
    </li>
  );
}
