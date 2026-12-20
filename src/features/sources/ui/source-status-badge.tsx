import { Info } from "lucide-react";
import { Badge } from "@/shared/ui/badge";
import { TipButton } from "@/shared/ui/tip-button";
import type { SourceStatus } from "../application/upload-source";
import { failureMessage } from "./source-display";
import { showsStatusBadge, statusLabel, statusTone } from "./source-status";

type SourceStatusBadgeProps = { status: SourceStatus; failureReason: string | null };

// A failed source explains itself: the badge is a button whose tooltip names the reason and what
// to do. The 44 px target is the button, the badge inside stays small.
export function SourceStatusBadge({ status, failureReason }: Readonly<SourceStatusBadgeProps>) {
  if (!showsStatusBadge(status)) return null;
  const badge = <Badge tone={statusTone(status)}>{statusLabel(status)}</Badge>;
  if (status !== "failed") return badge;

  return (
    <TipButton
      content={failureMessage(failureReason)}
      aria-label={`${statusLabel(status)}: Fehlergrund anzeigen`}
      className="focus-visible:ring-ring inline-flex min-h-11 cursor-help items-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
    >
      <Badge tone={statusTone(status)} className="gap-1">
        {statusLabel(status)}
        <Info aria-hidden className="size-3" />
      </Badge>
    </TipButton>
  );
}
