// How many bytes a new file exceeds the quota by, 0 if it fits (the limit itself is allowed).
export function quotaShortfallBytes(
  usedBytes: number,
  sizeBytes: number,
  maxBytes: number,
): number {
  return Math.max(0, usedBytes + sizeBytes - maxBytes);
}
