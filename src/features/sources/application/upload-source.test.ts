import { describe, expect, it, vi } from "vitest";
import {
  completeUpload,
  startUpload,
  type SourceRecord,
  type SourceRepository,
  type SourceStorage,
  type UploadLimits,
} from "./upload-source";

const OWNER = "owner-1";
const NOTEBOOK = "0b1a7a2e-6a4f-4c52-9d0e-6f1b7c2b9a10";
const SOURCE = "5c2d9e0a-1b3f-4a6c-8d7e-9f0a1b2c3d4e";
const LIMITS: UploadLimits = { maxFileBytes: 1000, maxUserStorageBytes: 5000 };
const PATH = `${OWNER}/${NOTEBOOK}/${SOURCE}.pdf`;

const RECORD: SourceRecord = {
  id: SOURCE,
  notebookId: NOTEBOOK,
  name: "a.pdf",
  status: "uploading",
  sizeBytes: 100,
  storagePath: PATH,
};

function sources(overrides: Partial<SourceRepository> = {}): SourceRepository {
  return {
    createWithinQuota: vi
      .fn()
      .mockResolvedValue({ status: "created", id: SOURCE, storagePath: PATH }),
    usedBytes: vi.fn().mockResolvedValue(4500),
    findOwned: vi.fn().mockResolvedValue(RECORD),
    markProcessing: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

const pdfHead = new TextEncoder().encode("%PDF-1.7");

function storage(overrides: Partial<SourceStorage> = {}): SourceStorage {
  return {
    createSignedUpload: vi.fn().mockResolvedValue({ uploadUrl: "https://storage.example/upload" }),
    inspect: vi.fn().mockResolvedValue({ sizeBytes: 100, head: pdfHead }),
    remove: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

const request = { notebookId: NOTEBOOK, fileName: "../Vertrag.pdf", sizeBytes: 100 };

describe("startUpload", () => {
  it("creates the source and hands out an upload URL", async () => {
    const ctx = { ownerId: OWNER, sources: sources(), storage: storage(), limits: LIMITS };

    const result = await startUpload(request, ctx);

    expect(result).toEqual({
      status: "ready-to-upload",
      sourceId: SOURCE,
      uploadUrl: "https://storage.example/upload",
    });
    expect(ctx.sources.createWithinQuota).toHaveBeenCalledWith(
      { ownerId: OWNER, notebookId: NOTEBOOK, name: "Vertrag.pdf", sizeBytes: 100 },
      LIMITS.maxUserStorageBytes,
    );
    expect(ctx.storage.createSignedUpload).toHaveBeenCalledWith(PATH);
  });

  const invalidSizes: [number, "empty" | "too-large"][] = [
    [0, "empty"],
    [1001, "too-large"],
  ];
  for (const [sizeBytes, reason] of invalidSizes) {
    it(`rejects a file of ${sizeBytes} bytes before anything is created`, async () => {
      const ctx = { ownerId: OWNER, sources: sources(), storage: storage(), limits: LIMITS };

      expect(await startUpload({ ...request, sizeBytes }, ctx)).toEqual({
        status: "invalid-file",
        reason,
      });
      expect(ctx.sources.createWithinQuota).not.toHaveBeenCalled();
    });
  }

  it("does not look at a notebook id that cannot be one", async () => {
    const ctx = { ownerId: OWNER, sources: sources(), storage: storage(), limits: LIMITS };

    expect(await startUpload({ ...request, notebookId: "beispiel" }, ctx)).toEqual({
      status: "notebook-not-found",
    });
    expect(ctx.sources.createWithinQuota).not.toHaveBeenCalled();
  });

  it("reports an exceeded storage quota with what is used and what is missing", async () => {
    const ctx = {
      ownerId: OWNER,
      sources: sources({
        createWithinQuota: vi.fn().mockResolvedValue({ status: "quota-exceeded" }),
      }),
      storage: storage(),
      limits: LIMITS,
    };

    expect(await startUpload({ ...request, sizeBytes: 600 }, ctx)).toEqual({
      status: "quota-exceeded",
      usedBytes: 4500,
      maxBytes: 5000,
      missingBytes: 100,
    });
    expect(ctx.sources.usedBytes).toHaveBeenCalledWith(OWNER);
    expect(ctx.storage.createSignedUpload).not.toHaveBeenCalled();
  });

  it("is unavailable when the used storage cannot be read after a refusal", async () => {
    const ctx = {
      ownerId: OWNER,
      sources: sources({
        createWithinQuota: vi.fn().mockResolvedValue({ status: "quota-exceeded" }),
        usedBytes: vi.fn().mockRejectedValue(new Error("down")),
      }),
      storage: storage(),
      limits: LIMITS,
    };

    expect(await startUpload(request, ctx)).toEqual({ status: "unavailable" });
  });

  it("reports a notebook that is not the user's", async () => {
    const ctx = {
      ownerId: OWNER,
      sources: sources({
        createWithinQuota: vi.fn().mockResolvedValue({ status: "notebook-not-found" }),
      }),
      storage: storage(),
      limits: LIMITS,
    };

    expect(await startUpload(request, ctx)).toEqual({ status: "notebook-not-found" });
  });

  it("is unavailable when the source cannot be created", async () => {
    const ctx = {
      ownerId: OWNER,
      sources: sources({ createWithinQuota: vi.fn().mockRejectedValue(new Error("down")) }),
      storage: storage(),
      limits: LIMITS,
    };

    expect(await startUpload(request, ctx)).toEqual({ status: "unavailable" });
  });

  it("removes the new source again when no upload URL can be created", async () => {
    const ctx = {
      ownerId: OWNER,
      sources: sources(),
      storage: storage({ createSignedUpload: vi.fn().mockRejectedValue(new Error("down")) }),
      limits: LIMITS,
    };

    expect(await startUpload(request, ctx)).toEqual({ status: "unavailable" });
    expect(ctx.sources.remove).toHaveBeenCalledWith(SOURCE);
  });
});

describe("completeUpload", () => {
  it("accepts a PDF and starts processing", async () => {
    const ctx = { ownerId: OWNER, sources: sources(), storage: storage(), limits: LIMITS };

    expect(await completeUpload(SOURCE, ctx)).toEqual({ status: "processing" });
    expect(ctx.sources.findOwned).toHaveBeenCalledWith(SOURCE, OWNER);
    expect(ctx.sources.markProcessing).toHaveBeenCalledWith(SOURCE);
  });

  it("rejects content that is not a PDF and removes file and source", async () => {
    const ctx = {
      ownerId: OWNER,
      sources: sources(),
      storage: storage({
        inspect: vi
          .fn()
          .mockResolvedValue({ sizeBytes: 50, head: new TextEncoder().encode("<html>") }),
      }),
      limits: LIMITS,
    };

    expect(await completeUpload(SOURCE, ctx)).toEqual({ status: "rejected", reason: "not-a-pdf" });
    expect(ctx.storage.remove).toHaveBeenCalledWith(PATH);
    expect(ctx.sources.remove).toHaveBeenCalledWith(SOURCE);
    expect(ctx.sources.markProcessing).not.toHaveBeenCalled();
  });

  it("rejects an uploaded file above the limit even if the announced size was fine", async () => {
    const ctx = {
      ownerId: OWNER,
      sources: sources(),
      storage: storage({ inspect: vi.fn().mockResolvedValue({ sizeBytes: 5000, head: pdfHead }) }),
      limits: LIMITS,
    };

    expect(await completeUpload(SOURCE, ctx)).toEqual({ status: "rejected", reason: "too-large" });
    expect(ctx.storage.remove).toHaveBeenCalledWith(PATH);
    expect(ctx.sources.remove).toHaveBeenCalledWith(SOURCE);
  });

  it("rejects a file whose real size differs from the announced one and frees its space", async () => {
    const ctx = {
      ownerId: OWNER,
      sources: sources(),
      storage: storage({ inspect: vi.fn().mockResolvedValue({ sizeBytes: 101, head: pdfHead }) }),
      limits: LIMITS,
    };

    expect(await completeUpload(SOURCE, ctx)).toEqual({
      status: "rejected",
      reason: "size-mismatch",
    });
    expect(ctx.storage.remove).toHaveBeenCalledWith(PATH);
    expect(ctx.sources.remove).toHaveBeenCalledWith(SOURCE);
  });

  it("rejects when nothing was uploaded", async () => {
    const ctx = {
      ownerId: OWNER,
      sources: sources(),
      storage: storage({ inspect: vi.fn().mockResolvedValue(null) }),
      limits: LIMITS,
    };

    expect(await completeUpload(SOURCE, ctx)).toEqual({ status: "rejected", reason: "missing" });
    expect(ctx.sources.remove).toHaveBeenCalledWith(SOURCE);
  });

  it("does not find a source of someone else", async () => {
    const ctx = {
      ownerId: OWNER,
      sources: sources({ findOwned: vi.fn().mockResolvedValue(null) }),
      storage: storage(),
      limits: LIMITS,
    };

    expect(await completeUpload(SOURCE, ctx)).toEqual({ status: "not-found" });
    expect(ctx.storage.inspect).not.toHaveBeenCalled();
  });

  it("does not look at something that cannot be a source id", async () => {
    const ctx = { ownerId: OWNER, sources: sources(), storage: storage(), limits: LIMITS };

    expect(await completeUpload("nope", ctx)).toEqual({ status: "not-found" });
    expect(ctx.sources.findOwned).not.toHaveBeenCalled();
  });

  it("leaves a source alone that is not waiting for its upload any more", async () => {
    const ctx = {
      ownerId: OWNER,
      sources: sources({
        findOwned: vi.fn().mockResolvedValue({ ...RECORD, status: "processing" }),
      }),
      storage: storage(),
      limits: LIMITS,
    };

    expect(await completeUpload(SOURCE, ctx)).toEqual({ status: "processing" });
    expect(ctx.storage.inspect).not.toHaveBeenCalled();
  });

  it("is unavailable when storage or database fail", async () => {
    const ctx = {
      ownerId: OWNER,
      sources: sources(),
      storage: storage({ inspect: vi.fn().mockRejectedValue(new Error("down")) }),
      limits: LIMITS,
    };

    expect(await completeUpload(SOURCE, ctx)).toEqual({ status: "unavailable" });
  });
});
