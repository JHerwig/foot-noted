import { FAILURE_REASONS, type FailureReason } from "../domain/failure-reason";
import type { DateOrigin, SourceSummary } from "../application/list-sources";

const DATE_EXPLANATIONS: Record<DateOrigin, string> = {
  xmp: "Erstellungsdatum der PDF-Datei laut XMP-Metadaten. Es kann vom Datum des Dokuments abweichen, z. B. nach einem Scan oder erneuten Export.",
  info: "Erstellungsdatum aus den älteren PDF-Dateiinformationen, da keine XMP-Metadaten vorhanden sind. Es wird von manchen Programmen nicht oder falsch gesetzt und kann vom Datum des Dokuments abweichen.",
};

const FAILURE_MESSAGES: Record<FailureReason, string> = {
  corrupt: "Die Datei ist beschädigt oder kein gültiges PDF. Lade eine intakte Kopie hoch.",
  encrypted: "Das PDF ist passwortgeschützt. Entferne den Schutz und lade es erneut hoch.",
  "too-many-pages":
    "Das PDF hat zu viele Seiten. Teile es in kleinere Dateien und lade sie einzeln hoch.",
  timeout: "Die Verarbeitung hat zu lange gedauert. Versuche es mit einem kleineren PDF.",
  memory:
    "Das PDF ist für die Verarbeitung zu aufwendig. Versuche es mit einem kleineren oder einfacheren PDF.",
  "scanned-no-ocr":
    "Das PDF enthält nur Bilder und keinen Text, etwa weil es ein Scan ist. Texterkennung wird nicht unterstützt. Lade ein PDF mit digitalem Text hoch.",
  unknown: "Die Verarbeitung ist fehlgeschlagen. Lade das PDF noch einmal hoch.",
};

// The creation date is a calendar date for the reader, so it is shown in UTC and does not shift
// with the time zone of the server.
const DATE_FORMAT = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeZone: "UTC" });

export function formatPageCount(pageCount: number | null): string | null {
  if (pageCount === null) return null;
  return pageCount === 1 ? "1 Seite" : `${pageCount} Seiten`;
}

export type DateDisplay = { text: string; explanation: string };

// Without a readable date nothing is shown (docs/features.md, F3).
export function dateDisplay(source: SourceSummary): DateDisplay | null {
  if (!source.originalDate || !source.originalDateOrigin) return null;
  return {
    text: DATE_FORMAT.format(source.originalDate),
    explanation: DATE_EXPLANATIONS[source.originalDateOrigin],
  };
}

function isFailureReason(value: string | null): value is FailureReason {
  return FAILURE_REASONS.some((reason) => reason === value);
}

export function failureMessage(reason: string | null): string {
  return FAILURE_MESSAGES[isFailureReason(reason) ? reason : "unknown"];
}

// The list refreshes by itself as long as a source is still being uploaded or processed.
export function hasOpenSources(sources: SourceSummary[]): boolean {
  return sources.some((source) => source.status === "uploading" || source.status === "processing");
}

const MAX_LISTED_PAGES = 5;

function joinGerman(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} und ${items.at(-1)}`;
}

// Names the pages that cannot be searched or cited, and what to do about it. Nothing when every
// page has text.
export function unreadablePagesMessage(pages: number[] | undefined): string | null {
  if (!pages || pages.length === 0) return null;

  const listed = pages.slice(0, MAX_LISTED_PAGES).map(String);
  const rest = pages.length - listed.length;
  const names = rest > 0 ? `${listed.join(", ")} und ${rest} weitere` : joinGerman(listed);
  const label = pages.length === 1 ? "Seite" : "Seiten";
  const verb = pages.length === 1 ? "enthält" : "enthalten";
  return `${label} ${names} ${verb} keinen lesbaren Text, etwa weil sie gescannt sind. Sie lassen sich nicht durchsuchen oder zitieren. Lade bei Bedarf ein PDF mit digitalem Text hoch.`;
}
