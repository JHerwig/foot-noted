import type { FailureReason } from "../domain/failure-reason";
import type { DateOrigin } from "./list-sources";

export type ExtractedPage = { pageNumber: number; text: string };

export type ExtractionResult =
  | {
      status: "extracted";
      pageCount: number;
      pages: ExtractedPage[];
      originalDate: { date: Date; origin: DateOrigin } | null;
    }
  | { status: "failed"; reason: FailureReason };

// Implemented by the infrastructure layer in a child process with time and memory limits
// (ADR 0009), faked in tests. Never throws: every outcome is part of the result.
export type PdfExtractor = {
  extract(pdf: Uint8Array): Promise<ExtractionResult>;
};
