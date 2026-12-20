import { Info } from "lucide-react";
import { Badge, type BadgeTone } from "@/shared/ui/badge";
import { TipButton } from "@/shared/ui/tip-button";
import type { SourceStatus } from "../application/upload-source";
import { failureMessage, unreadablePagesMessage } from "./source-display";
import {
  INCOMPLETE_LABEL,
  isIncomplete,
  showsStatusBadge,
  statusLabel,
  statusTone,
} from "./source-status";

type SourceStatusBadgeProps = {
  status: SourceStatus;
  failureReason: string | null;
  unreadablePages?: number[];
};

type ExplainedBadgeProps = { label: string; tone: BadgeTone; explanation: string; action: string };

// The badge is a button whose tooltip explains the state and what to do. The pseudo-element grows
// the touch target to 44 px around the small badge.
function ExplainedBadge({ label, tone, explanation, action }: Readonly<ExplainedBadgeProps>) {
  return (
    <TipButton
      content={explanation}
      aria-label={`${label}: ${action}`}
      className="focus-visible:ring-ring relative inline-flex cursor-help items-center rounded-full after:absolute after:-inset-y-3.5 after:inset-x-0 after:content-[''] focus-visible:ring-2 focus-visible:outline-none"
    >
      <Badge tone={tone} className="gap-1">
        {label}
        <Info aria-hidden className="size-3" />
      </Badge>
    </TipButton>
  );
}

export function SourceStatusBadge({
  status,
  failureReason,
  unreadablePages,
}: Readonly<SourceStatusBadgeProps>) {
  if (status === "failed") {
    return (
      <ExplainedBadge
        label={statusLabel(status)}
        tone={statusTone(status)}
        explanation={failureMessage(failureReason)}
        action="Fehlergrund anzeigen"
      />
    );
  }
  const gaps = isIncomplete(status, unreadablePages)
    ? unreadablePagesMessage(unreadablePages)
    : null;
  if (gaps) {
    return (
      <ExplainedBadge
        label={INCOMPLETE_LABEL}
        tone="warning"
        explanation={gaps}
        action="betroffene Seiten anzeigen"
      />
    );
  }
  if (!showsStatusBadge(status)) return null;
  return <Badge tone={statusTone(status)}>{statusLabel(status)}</Badge>;
}
