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

// A new run can only help when the cause may be temporary, such as a busy server. A broken,
// protected, too long or scanned PDF fails the same way again. A reason we do not know counts as
// unknown, so it may be retried.
const RETRYABLE_REASONS: readonly FailureReason[] = ["timeout", "unknown"];

export function isRetryable(reason: string | null): boolean {
  const known = FAILURE_REASONS.find((candidate) => candidate === reason) ?? "unknown";
  return RETRYABLE_REASONS.includes(known);
}
