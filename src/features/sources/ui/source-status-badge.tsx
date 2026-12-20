import { Badge } from "@/shared/ui/badge";
import type { SourceStatus } from "../application/upload-source";
import { statusLabel, statusTone } from "./source-status";

export function SourceStatusBadge({ status }: Readonly<{ status: SourceStatus }>) {
  return <Badge tone={statusTone(status)}>{statusLabel(status)}</Badge>;
}
