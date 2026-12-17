import { z } from "zod";
import type { FailureReason } from "../domain/failure-reason";
import type { DateOrigin } from "./list-sources";
import type { SourceRepository } from "./upload-source";

export type ExtractedPage = { pageNumber: number; text: string };

export type ExtractedSource = {
  pageCount: number;
  pages: ExtractedPage[];
  originalDate: { date: Date; origin: DateOrigin } | null;
};

export type ExtractionResult =
  ({ status: "extracted" } & ExtractedSource) | { status: "failed"; reason: FailureReason };

// Implemented by the infrastructure layer in a child process with time and memory limits
// (ADR 0009), faked in tests. Never throws: every outcome is part of the result.
export type PdfExtractor = {
  extract(pdf: Uint8Array): Promise<ExtractionResult>;
};

// Implemented by the infrastructure layer, faked in tests. Throws when the database fails.
export type ProcessingStore = {
  // Does nothing unless the source is still "processing".
  saveExtracted(sourceId: string, extracted: ExtractedSource): Promise<void>;
  markFailed(sourceId: string, reason: FailureReason): Promise<void>;
};

// Implemented by the infrastructure layer (private bucket), faked in tests.
export type SourceDownloader = {
  download(path: string): Promise<Uint8Array | null>;
};

export type ProcessSourceContext = {
  ownerId: string;
  sources: Pick<SourceRepository, "findOwned">;
  files: SourceDownloader;
  extractor: PdfExtractor;
  store: ProcessingStore;
};

export type ProcessSourceResult =
  | { status: "ready" }
  | { status: "failed"; reason: FailureReason }
  | { status: "not-found" }
  | { status: "skipped" };

const idSchema = z.uuid();

// A source whose pages carry no text at all is a scan. OCR is not supported, and a source
// without text could never be cited, so it counts as failed instead of ready.
function hasText(pages: ExtractedPage[]): boolean {
  return pages.some((page) => page.text.trim() !== "");
}

// Never throws: whatever goes wrong ends in a failed source, so none stays "processing".
export async function processSource(
  sourceId: string,
  ctx: ProcessSourceContext,
): Promise<ProcessSourceResult> {
  if (!idSchema.safeParse(sourceId).success) return { status: "not-found" };

  try {
    const source = await ctx.sources.findOwned(sourceId, ctx.ownerId);
    if (!source) return { status: "not-found" };
    if (source.status !== "processing") return { status: "skipped" };

    return await extractAndStore(source.id, source.storagePath, ctx);
  } catch {
    // Best effort: when the database itself is down this fails too, and the source stays in
    // "processing" until it is retried.
    await ctx.store.markFailed(sourceId, "unknown").catch(() => undefined);
    return { status: "failed", reason: "unknown" };
  }
}

async function extractAndStore(
  sourceId: string,
  storagePath: string,
  ctx: ProcessSourceContext,
): Promise<ProcessSourceResult> {
  const pdf = await ctx.files.download(storagePath);
  const result: ExtractionResult = pdf
    ? await ctx.extractor.extract(pdf)
    : { status: "failed", reason: "unknown" };

  if (result.status === "extracted" && hasText(result.pages)) {
    await ctx.store.saveExtracted(sourceId, result);
    return { status: "ready" };
  }

  const reason = result.status === "failed" ? result.reason : "scanned-no-ocr";
  await ctx.store.markFailed(sourceId, reason);
  return { status: "failed", reason };
}
