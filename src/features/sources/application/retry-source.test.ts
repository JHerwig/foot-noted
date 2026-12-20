import { describe, expect, it, vi } from "vitest";
import { retrySource, type RetrySourceContext } from "./retry-source";
import type { SourceRecord } from "./upload-source";

const OWNER = "11111111-1111-4111-8111-111111111111";
const SOURCE_ID = "33333333-3333-4333-8333-333333333333";

function record(status: SourceRecord["status"]): SourceRecord {
  return {
    id: SOURCE_ID,
    notebookId: "n",
    name: "Skript",
    status,
    sizeBytes: 1,
    storagePath: "p",
  };
}

function context(found: SourceRecord | null, restarted = true) {
  const restartProcessing = vi.fn().mockResolvedValue(restarted);
  const ctx: RetrySourceContext = {
    ownerId: OWNER,
    sources: { findOwned: vi.fn().mockResolvedValue(found) },
    retry: { restartProcessing },
  };
  return { ctx, restartProcessing };
}

describe("retrySource", () => {
  it("puts a failed source back to processing", async () => {
    const { ctx, restartProcessing } = context(record("failed"));

    expect(await retrySource(SOURCE_ID, ctx)).toEqual({ status: "restarted" });
    expect(restartProcessing).toHaveBeenCalledWith(SOURCE_ID);
  });

  it("does not touch a source that is not failed", async () => {
    for (const status of ["uploading", "processing", "ready"] as const) {
      const { ctx, restartProcessing } = context(record(status));

      expect(await retrySource(SOURCE_ID, ctx)).toEqual({ status: "not-failed" });
      expect(restartProcessing).not.toHaveBeenCalled();
    }
  });

  it("reports a second click as not failed when the first one already restarted it", async () => {
    const { ctx } = context(record("failed"), false);

    expect(await retrySource(SOURCE_ID, ctx)).toEqual({ status: "not-failed" });
  });

  it("finds no source of another user or with a broken id", async () => {
    const { ctx, restartProcessing } = context(null);

    expect(await retrySource(SOURCE_ID, ctx)).toEqual({ status: "not-found" });
    expect(await retrySource("kein-uuid", ctx)).toEqual({ status: "not-found" });
    expect(restartProcessing).not.toHaveBeenCalled();
  });

  it("reports an unavailable database", async () => {
    const { ctx, restartProcessing } = context(record("failed"));
    restartProcessing.mockRejectedValue(new Error("down"));

    expect(await retrySource(SOURCE_ID, ctx)).toEqual({ status: "unavailable" });
  });
});
