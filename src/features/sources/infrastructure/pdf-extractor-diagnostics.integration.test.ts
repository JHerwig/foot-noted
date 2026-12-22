import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makePdf } from "@/test-support/pdf";
import { createPdfExtractor } from "./pdf-extractor";

const MEGABYTE = 1024 * 1024;
const OPTIONS = { maxPages: 5, timeoutMs: 20_000, maxRssBytes: 512 * MEGABYTE };
const SOME_PDF = makePdf(["Hallo Welt"]);

const scratch = mkdtempSync(join(tmpdir(), "pdf-extractor-diagnostics-"));

function stubWorker(name: string, source: string): string {
  const path = join(scratch, `${name}.mjs`);
  writeFileSync(path, source);
  return path;
}

function extractorReporting(workerPath: string, reports: string[]) {
  return createPdfExtractor({
    ...OPTIONS,
    workerPath,
    onWorkerCrash: (diagnostic) => reports.push(diagnostic),
  });
}

describe("pdf extractor crash diagnostics", () => {
  it("reports what a crashed worker wrote to stderr", async () => {
    const reports: string[] = [];
    const workerPath = stubWorker(
      "crash-with-message",
      'process.stderr.write("Cannot find package pdfjs-dist"); process.exit(1);',
    );

    const result = await extractorReporting(workerPath, reports).extract(SOME_PDF);

    expect(result).toEqual({ status: "failed", reason: "unknown" });
    expect(reports).toHaveLength(1);
    expect(reports[0]).toContain("Cannot find package pdfjs-dist");
  });

  it("reports a worker script that does not exist", async () => {
    const reports: string[] = [];

    await extractorReporting(join(scratch, "missing.mjs"), reports).extract(SOME_PDF);

    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatch(/missing\.mjs/);
  });

  it("reports nothing when the worker delivers a result", async () => {
    const reports: string[] = [];
    const workerPath = stubWorker(
      "noisy-success",
      'process.stderr.write("canvas warning"); process.stdout.write(JSON.stringify({ status: "failed", reason: "corrupt" }));',
    );

    const result = await extractorReporting(workerPath, reports).extract(SOME_PDF);

    expect(result).toEqual({ status: "failed", reason: "corrupt" });
    expect(reports).toEqual([]);
  });
});
