import { describe, expect, it } from "vitest";
import { startUpload, type SourceRepository, type SourceStorage } from "./upload-source";

const NOTEBOOK = "0b1a7a2e-6a4f-4c52-9d0e-6f1b7c2b9a10";
const SOURCE = "5c2d9e0a-1b3f-4a6c-8d7e-9f0a1b2c3d4e";

describe("startUpload when the cleanup after a failed upload URL fails too", () => {
  it("still reports the database or storage as unavailable", async () => {
    const sources = {
      createWithinQuota: () =>
        Promise.resolve({ status: "created" as const, id: SOURCE, storagePath: "p" }),
      remove: () => Promise.reject(new Error("db down")),
    } as unknown as SourceRepository;
    const storage = {
      createSignedUpload: () => Promise.reject(new Error("storage down")),
    } as unknown as SourceStorage;

    const result = await startUpload(
      { notebookId: NOTEBOOK, fileName: "a.pdf", sizeBytes: 10 },
      {
        ownerId: "owner",
        sources,
        storage,
        limits: { maxFileBytes: 1000, maxUserStorageBytes: 5000 },
      },
    );

    expect(result).toEqual({ status: "unavailable" });
  });
});
