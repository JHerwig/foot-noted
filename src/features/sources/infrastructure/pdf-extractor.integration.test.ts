import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makePdf } from "@/test-support/pdf";
import { createPdfExtractor, type PdfExtractorOptions } from "./pdf-extractor";

const REAL_WORKER = join(__dirname, "extract-worker.ts");
const MEGABYTE = 1024 * 1024;
const OPTIONS = { maxPages: 5, timeoutMs: 20_000, maxRssBytes: 512 * MEGABYTE };

const scratch = mkdtempSync(join(tmpdir(), "pdf-extractor-"));

function stubWorker(name: string, source: string): string {
  const path = join(scratch, `${name}.mjs`);
  writeFileSync(path, source);
  return path;
}

function extractorWith(overrides: Partial<PdfExtractorOptions> & { workerPath?: string } = {}) {
  return createPdfExtractor({ workerPath: REAL_WORKER, ...OPTIONS, ...overrides });
}

const SOME_PDF = makePdf(["Hallo Welt"]);

describe("pdf extractor with the real worker", () => {
  it("extracts the text per page and counts the pages", async () => {
    const pdf = makePdf(["Erste Seite", "Zweite Seite mit Umlauten: äöüß", ""]);

    const result = await extractorWith().extract(pdf);

    expect(result).toEqual({
      status: "extracted",
      pageCount: 3,
      pages: [
        { pageNumber: 1, text: "Erste Seite" },
        { pageNumber: 2, text: "Zweite Seite mit Umlauten: äöüß" },
        { pageNumber: 3, text: "" },
      ],
      originalDate: null,
    });
  });

  it("prefers the XMP creation date and names its origin", async () => {
    const pdf = makePdf(["x"], {
      xmpCreateDate: "2023-05-06T07:08:09Z",
      infoCreationDate: "D:20240102030405Z",
    });

    const result = await extractorWith().extract(pdf);

    expect(result).toMatchObject({
      originalDate: { date: new Date("2023-05-06T07:08:09Z"), origin: "xmp" },
    });
  });

  it("falls back to the creation date of the document information", async () => {
    const result = await extractorWith().extract(
      makePdf(["x"], { infoCreationDate: "D:20240102030405Z" }),
    );

    expect(result).toMatchObject({
      originalDate: { date: new Date("2024-01-02T03:04:05Z"), origin: "info" },
    });
  });

  it("reads a creation date that has a time zone offset", async () => {
    const result = await extractorWith().extract(
      makePdf(["x"], { infoCreationDate: "D:20240102030405+02'00'" }),
    );

    expect(result).toMatchObject({
      originalDate: { date: new Date("2024-01-02T01:04:05Z"), origin: "info" },
    });
  });

  it("gives no date when the PDF has none", async () => {
    expect(await extractorWith().extract(SOME_PDF)).toMatchObject({ originalDate: null });
  });

  it("refuses a PDF with more pages than allowed", async () => {
    const pdf = makePdf(Array.from({ length: 6 }, (_, index) => `Seite ${index}`));

    expect(await extractorWith().extract(pdf)).toEqual({
      status: "failed",
      reason: "too-many-pages",
    });
  });

  it("reports a file that is not a PDF as corrupt", async () => {
    const result = await extractorWith().extract(new TextEncoder().encode("<html>nope</html>"));

    expect(result).toEqual({ status: "failed", reason: "corrupt" });
  });

  it("reports a truncated PDF as corrupt", async () => {
    const result = await extractorWith().extract(SOME_PDF.slice(0, 40));

    expect(result).toEqual({ status: "failed", reason: "corrupt" });
  });
});

describe("pdf extractor limits", () => {
  it("ends a worker that runs too long and reports a timeout", async () => {
    const workerPath = stubWorker("sleep", "setTimeout(() => {}, 60_000);");
    const startedAt = Date.now();

    const result = await extractorWith({ workerPath, timeoutMs: 300 }).extract(SOME_PDF);

    expect(result).toEqual({ status: "failed", reason: "timeout" });
    expect(Date.now() - startedAt).toBeLessThan(10_000);
  });

  it("reports a worker that crashes without output", async () => {
    const workerPath = stubWorker("crash", "process.exit(3);");

    expect(await extractorWith({ workerPath }).extract(SOME_PDF)).toEqual({
      status: "failed",
      reason: "unknown",
    });
  });

  it("reports output that is not what the worker promises", async () => {
    const workerPath = stubWorker("garbage", 'process.stdout.write("{\\"status\\":\\"maybe\\"}");');

    expect(await extractorWith({ workerPath }).extract(SOME_PDF)).toEqual({
      status: "failed",
      reason: "unknown",
    });
  });

  it("reports a worker that cannot be started", async () => {
    const result = await extractorWith({ workerPath: join(scratch, "does-not-exist.mjs") }).extract(
      SOME_PDF,
    );

    expect(result).toEqual({ status: "failed", reason: "unknown" });
  });

  it("ends a worker that exhausts its heap and reports memory", async () => {
    const workerPath = stubWorker(
      "hog",
      "const keep = []; for (;;) keep.push(new Array(1_000_000).fill(1));",
    );

    const result = await extractorWith({ workerPath, maxRssBytes: 128 * MEGABYTE }).extract(
      SOME_PDF,
    );

    expect(result).toEqual({ status: "failed", reason: "memory" });
  });

  // The resident memory is read from /proc, which exists on Linux only (ADR 0009).
  describe.runIf(process.platform === "linux")("on Linux", () => {
    it("ends a worker whose memory outside the heap grows too large", async () => {
      const workerPath = stubWorker(
        "native-hog",
        "const keep = []; setInterval(() => keep.push(Buffer.alloc(16 * 1024 * 1024, 1)), 10);",
      );

      const result = await extractorWith({
        workerPath,
        maxRssBytes: 200 * MEGABYTE,
        timeoutMs: 30_000,
      }).extract(SOME_PDF);

      expect(result).toEqual({ status: "failed", reason: "memory" });
    });
  });
});
