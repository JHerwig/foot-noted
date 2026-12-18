import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { quoteAppearsOnPage } from "@/features/chat/domain/citation";
import { createPdfExtractor } from "@/features/sources/infrastructure/pdf-extractor";
import { DEMO_DOCUMENTS } from "./demo-content";
import { writeTextPdf } from "./pdf-writer";

const MEGABYTE = 1024 * 1024;
const extractor = createPdfExtractor({
  workerPath: join(process.cwd(), "src/features/sources/infrastructure/extract-worker.ts"),
  maxPages: 50,
  timeoutMs: 20_000,
  maxRssBytes: 512 * MEGABYTE,
});

describe("the demo documents run through the real extraction", () => {
  for (const { fileName, document } of DEMO_DOCUMENTS) {
    it(`${fileName}: pages, text and date come out as written`, async () => {
      const result = await extractor.extract(writeTextPdf(document));

      expect(result.status).toBe("extracted");
      if (result.status !== "extracted") return;
      expect(result.pageCount).toBe(document.pages.length);
      expect(result.originalDate?.date.getUTCFullYear()).toBe(document.createdAt.getUTCFullYear());
      document.pages.forEach((page, index) => {
        const text = result.pages[index]?.text ?? "";
        for (const paragraph of page.paragraphs) {
          expect(quoteAppearsOnPage(paragraph, text) || paragraph.length < 12, paragraph).toBe(
            true,
          );
        }
      });
    });
  }
});
