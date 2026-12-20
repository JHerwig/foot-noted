import { Badge } from "@/shared/ui/badge";
import type { SourceStatus } from "../application/upload-source";
import { showsStatusBadge, statusLabel, statusTone } from "./source-status";

export function SourceStatusBadge({ status }: Readonly<{ status: SourceStatus }>) {
  if (!showsStatusBadge(status)) return null;
  return <Badge tone={statusTone(status)}>{statusLabel(status)}</Badge>;
}
