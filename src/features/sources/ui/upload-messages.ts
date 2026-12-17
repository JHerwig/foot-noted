import type { CompleteUploadResult, StartUploadResult } from "../application/upload-source";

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
    case "limit-reached":
      return `Dieses Notebook hat bereits ${result.max} Quellen. Lösche eine Quelle, um eine neue hinzuzufügen.`;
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
      return "Die Datei ist nicht angekommen. Bitte versuche es erneut.";
    case "not-found":
      return "Diese Quelle gibt es nicht mehr.";
    case "unavailable":
      return UNAVAILABLE;
  }
}
