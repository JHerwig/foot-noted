import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makePdf } from "@/test-support/pdf";
import { createPdfExtractor } from "./pdf-extractor";

const MEGABYTE = 1024 * 1024;
const extractor = createPdfExtractor({
  workerPath: join(__dirname, "extract-worker.ts"),
  maxPages: 5,
  timeoutMs: 20_000,
  maxRssBytes: 512 * MEGABYTE,
});

describe("pdf extractor failure reasons", () => {
  it("reports a password protected PDF as encrypted", async () => {
    const result = await extractor.extract(makePdf(["Geheim"], { passwordProtected: true }));

    expect(result).toEqual({ status: "failed", reason: "encrypted" });
  });

  it("reports a PDF without any pages' text as extracted, leaving the scan decision to the caller", async () => {
    const result = await extractor.extract(makePdf(["", ""]));

    expect(result).toMatchObject({
      status: "extracted",
      pages: [
        { pageNumber: 1, text: "" },
        { pageNumber: 2, text: "" },
      ],
    });
  });
});
