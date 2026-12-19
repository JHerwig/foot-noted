import type { CompleteUploadResult, StartUploadResult } from "../application/upload-source";
import { formatMegabytes } from "../domain/storage-quota";

const UNAVAILABLE =
  "Der Upload hat gerade nicht geklappt. Bitte versuche es in einem Moment erneut.";

function tooLarge(maxFileMb: number): string {
  return `Die Datei ist zu groß. Erlaubt sind höchstens ${maxFileMb} MB.`;
}

// Only outcomes that stop the upload have a message.
export function startMessage(
  result: Exclude<StartUploadResult, { status: "ready-to-upload" }>,
  maxFileMb: number,
): string {
  switch (result.status) {
    case "invalid-file":
      return result.reason === "empty" ? "Die Datei ist leer." : tooLarge(maxFileMb);
    case "quota-exceeded":
      return `Dafür fehlen ${formatMegabytes(result.missingBytes)} MB Speicher (${formatMegabytes(result.usedBytes)} von ${formatMegabytes(result.maxBytes)} MB belegt). Lösche Quellen, um Platz zu schaffen.`;
    case "notebook-not-found":
      return "Dieses Notebook gibt es nicht.";
    case "unavailable":
      return UNAVAILABLE;
  }
}

export function completeMessage(
  result: Exclude<CompleteUploadResult, { status: "processing" }>,
  maxFileMb: number,
): string {
  switch (result.status) {
    case "rejected":
      if (result.reason === "not-a-pdf")
        return "Das ist kein gültiges PDF. Bitte wähle eine andere Datei.";
      if (result.reason === "too-large") return tooLarge(maxFileMb);
      if (result.reason === "size-mismatch")
        return "Die Datei ist nicht vollständig angekommen. Bitte versuche es erneut.";
      return "Die Datei ist nicht angekommen. Bitte versuche es erneut.";
    case "not-found":
      return "Diese Quelle gibt es nicht mehr.";
    case "unavailable":
      return UNAVAILABLE;
  }
}
