import type { SourceSummary } from "../application/list-sources";
import { dateDisplay, failureMessage, formatPageCount } from "./source-display";
import { SourceDate } from "./source-date";
import { statusLabel } from "./source-status";

export function SourceCard({ source }: Readonly<{ source: SourceSummary }>) {
  const pages = formatPageCount(source.pageCount);
  const date = dateDisplay(source);

  return (
    <li className="border-line bg-card flex flex-col gap-1 rounded-lg border p-3">
      <span className="font-medium break-words">{source.name}</span>
      <span className="text-muted-foreground flex flex-wrap items-center gap-x-3 text-xs">
        <span>{statusLabel(source.status)}</span>
        {pages ? <span>{pages}</span> : null}
        {date ? <SourceDate text={date.text} explanation={date.explanation} /> : null}
      </span>
      {source.status === "failed" ? (
        <p className="text-destructive text-xs">{failureMessage(source.failureReason)}</p>
      ) : null}
    </li>
  );
}
