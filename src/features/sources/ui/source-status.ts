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

// The usual state needs no highlight: a finished source shows no badge, and a running upload is
// told apart by the upload button itself.
const BADGE_STATUSES: readonly SourceStatus[] = ["processing", "failed"];

export function showsStatusBadge(status: SourceStatus): boolean {
  return BADGE_STATUSES.includes(status);
}

export const INCOMPLETE_LABEL = "Unvollständig";

// A finished source with pages that have no text cannot be searched or cited as a whole. It stays
// "ready", but the list calls it incomplete, so that the gap is not overlooked.
export function isIncomplete(status: SourceStatus, unreadablePages: number[] | undefined): boolean {
  return status === "ready" && (unreadablePages?.length ?? 0) > 0;
}
