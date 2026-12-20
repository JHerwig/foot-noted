import { describe, expect, it } from "vitest";
import type { FailureReason } from "../domain/failure-reason";
import {
  processSource,
  type ExtractedSource,
  type ExtractionResult,
  type ProcessSourceContext,
} from "./process-source";
import type { SourceRecord, SourceRepository } from "./upload-source";

const OWNER = "11111111-1111-4111-8111-111111111111";
const STRANGER = "22222222-2222-4222-8222-222222222222";
const SOURCE_ID = "33333333-3333-4333-8333-333333333333";

const record: SourceRecord = {
  id: SOURCE_ID,
  notebookId: "44444444-4444-4444-8444-444444444444",
  name: "Skript",
  status: "processing",
  sizeBytes: 100,
  storagePath: "owner/source.pdf",
};

function extracted(texts: string[]): ExtractionResult {
  return {
    status: "extracted",
    pageCount: texts.length,
    pages: texts.map((text, index) => ({ pageNumber: index + 1, text })),
    originalDate: null,
  };
}

function setup(
  options: {
    source?: SourceRecord;
    file?: Uint8Array | null;
    result?: ExtractionResult;
    failWith?: "download" | "extract" | "save";
  } = {},
) {
  const calls = {
    saved: [] as { id: string; extracted: ExtractedSource }[],
    failed: [] as { id: string; reason: FailureReason }[],
    downloads: [] as string[],
  };
  const source = options.source ?? record;
  const file = options.file === undefined ? new Uint8Array([1]) : options.file;

  const ctx: ProcessSourceContext = {
    ownerId: OWNER,
    sources: {
      findOwned: (id, ownerId) =>
        Promise.resolve(id === source.id && ownerId === OWNER ? source : null),
    } as SourceRepository,
    files: {
      download(path) {
        calls.downloads.push(path);
        if (options.failWith === "download") return Promise.reject(new Error("storage down"));
        return Promise.resolve(file);
      },
    },
    extractor: {
      extract() {
        if (options.failWith === "extract") return Promise.reject(new Error("spawn failed"));
        return Promise.resolve(options.result ?? extracted(["Text"]));
      },
    },
    store: {
      saveExtracted(id, value) {
        if (options.failWith === "save") return Promise.reject(new Error("db down"));
        calls.saved.push({ id, extracted: value });
        return Promise.resolve();
      },
      markFailed(id, reason) {
        calls.failed.push({ id, reason });
        return Promise.resolve();
      },
    },
  };
  return { ctx, calls };
}

describe("processSource", () => {
  it("stores the extracted pages and reports the source as ready", async () => {
    const { ctx, calls } = setup({ result: extracted(["Eins", "Zwei"]) });

    expect(await processSource(SOURCE_ID, ctx)).toEqual({ status: "ready" });
    expect(calls.downloads).toEqual(["owner/source.pdf"]);
    expect(calls.saved).toHaveLength(1);
    expect(calls.saved[0]?.extracted.pages).toEqual([
      { pageNumber: 1, text: "Eins" },
      { pageNumber: 2, text: "Zwei" },
    ]);
    expect(calls.failed).toEqual([]);
  });

  it("keeps pages without text when the other pages have some", async () => {
    const { ctx, calls } = setup({ result: extracted(["Eins", "  ", "Drei"]) });

    expect(await processSource(SOURCE_ID, ctx)).toEqual({ status: "ready" });
    expect(calls.saved[0]?.extracted.pages).toHaveLength(3);
  });

  it("fails a PDF without any text as a scan", async () => {
    const { ctx, calls } = setup({ result: extracted(["", " \n"]) });

    expect(await processSource(SOURCE_ID, ctx)).toEqual({
      status: "failed",
      reason: "scanned-no-ocr",
    });
    expect(calls.failed).toEqual([{ id: SOURCE_ID, reason: "scanned-no-ocr" }]);
    expect(calls.saved).toEqual([]);
  });

  it("passes on the reason when the extraction fails", async () => {
    const { ctx, calls } = setup({ result: { status: "failed", reason: "encrypted" } });

    expect(await processSource(SOURCE_ID, ctx)).toEqual({ status: "failed", reason: "encrypted" });
    expect(calls.failed).toEqual([{ id: SOURCE_ID, reason: "encrypted" }]);
  });

  it("fails the source when its file is gone", async () => {
    const { ctx, calls } = setup({ file: null });

    expect(await processSource(SOURCE_ID, ctx)).toEqual({ status: "failed", reason: "unknown" });
    expect(calls.failed).toEqual([{ id: SOURCE_ID, reason: "unknown" }]);
  });

  it("does not touch a source that is not being processed", async () => {
    for (const status of ["uploading", "ready", "failed"] as const) {
      const { ctx, calls } = setup({ source: { ...record, status } });

      expect(await processSource(SOURCE_ID, ctx)).toEqual({ status: "skipped" });
      expect(calls.downloads).toEqual([]);
    }
  });

  it("does not find the source of somebody else", async () => {
    const { ctx, calls } = setup();

    expect(await processSource(SOURCE_ID, { ...ctx, ownerId: STRANGER })).toEqual({
      status: "not-found",
    });
    expect(calls.downloads).toEqual([]);
  });

  it("does not look up an id that is not a UUID", async () => {
    const { ctx } = setup();

    expect(await processSource("nope", ctx)).toEqual({ status: "not-found" });
  });

  it("never throws, whichever step breaks", async () => {
    for (const failWith of ["download", "extract", "save"] as const) {
      const { ctx } = setup({ failWith });

      expect(await processSource(SOURCE_ID, ctx)).toEqual({ status: "failed", reason: "unknown" });
    }
  });

  it("marks the source failed when saving the result breaks", async () => {
    const { ctx, calls } = setup({ failWith: "extract" });

    await processSource(SOURCE_ID, ctx);

    expect(calls.failed).toEqual([{ id: SOURCE_ID, reason: "unknown" }]);
  });

  it("still reports failure when even marking it failed breaks", async () => {
    const { ctx } = setup({ failWith: "extract" });
    const broken = {
      ...ctx,
      store: { ...ctx.store, markFailed: () => Promise.reject(new Error("db down")) },
    };

    expect(await processSource(SOURCE_ID, broken)).toEqual({ status: "failed", reason: "unknown" });
  });
});
