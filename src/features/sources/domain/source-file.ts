export const SOURCE_NAME_MAX_LENGTH = 120;

const FALLBACK_NAME = "Dokument.pdf";
const PDF_SIGNATURE = "%PDF-";
const BYTES_PER_MB = 1024 * 1024;

// The name is for display only. Storage paths are generated on the server and never contain it.
export function displayNameFor(fileName: string): string {
  const lastSegment = fileName.split(/[\\/]/).pop() ?? "";
  const cleaned = lastSegment
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned === "" || cleaned === "." || cleaned === "..") return FALLBACK_NAME;
  if (cleaned.length <= SOURCE_NAME_MAX_LENGTH) return cleaned;

  const extension = /\.[A-Za-z0-9]{1,8}$/.exec(cleaned)?.[0] ?? "";
  return `${cleaned.slice(0, SOURCE_NAME_MAX_LENGTH - extension.length)}${extension}`;
}

// What counts is the content, not the extension or the declared type.
export function hasPdfSignature(head: Uint8Array): boolean {
  if (head.length < PDF_SIGNATURE.length) return false;
  return new TextDecoder("latin1").decode(head.slice(0, PDF_SIGNATURE.length)) === PDF_SIGNATURE;
}

export type FileSizeCheck = { ok: true } | { ok: false; reason: "empty" | "too-large" };

export function checkFileSize(sizeBytes: number, maxBytes: number): FileSizeCheck {
  if (!Number.isInteger(sizeBytes) || sizeBytes <= 0) return { ok: false, reason: "empty" };
  if (sizeBytes > maxBytes) return { ok: false, reason: "too-large" };
  return { ok: true };
}

export function megabytesToBytes(megabytes: number): number {
  return megabytes * BYTES_PER_MB;
}
