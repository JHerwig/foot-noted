import type { BadgeTone } from "@/shared/ui/badge";
import type { SourceStatus } from "../application/upload-source";

const LABELS: Record<SourceStatus, string> = {
  uploading: "Wird hochgeladen",
  processing: "In Verarbeitung",
  ready: "Bereit",
  failed: "Fehlgeschlagen",
};

export function statusLabel(status: SourceStatus): string {
  return LABELS[status];
}

const TONES: Record<SourceStatus, BadgeTone> = {
  uploading: "neutral",
  processing: "warning",
  ready: "success",
  failed: "danger",
};

export function statusTone(status: SourceStatus): BadgeTone {
  return TONES[status];
}
