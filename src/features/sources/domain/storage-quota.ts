const BYTES_PER_MEGABYTE = 1024 * 1024;
const MINIMUM_SHOWN_MEGABYTES = 0.1;

// How many bytes a new file exceeds the quota by, 0 if it fits (the limit itself is allowed).
export function quotaShortfallBytes(
  usedBytes: number,
  sizeBytes: number,
  maxBytes: number,
): number {
  return Math.max(0, usedBytes + sizeBytes - maxBytes);
}

// Rounded up to one decimal so that a remainder is never shown as free or as nothing.
export function formatMegabytes(bytes: number): string {
  const megabytes = bytes <= 0 ? 0 : Math.max(MINIMUM_SHOWN_MEGABYTES, bytes / BYTES_PER_MEGABYTE);
  return new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 }).format(
    Math.ceil(megabytes * 10) / 10,
  );
}
