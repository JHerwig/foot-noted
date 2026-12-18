// Why a source could not be processed. Stored as text, so the values are part of the schema.
export const FAILURE_REASONS = [
  "corrupt",
  "encrypted",
  "too-many-pages",
  "timeout",
  "memory",
  "scanned-no-ocr",
  "unknown",
] as const;

export type FailureReason = (typeof FAILURE_REASONS)[number];
