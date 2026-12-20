import { describe, expect, it } from "vitest";
import { notebookStorageShare } from "./notebook-storage-share";

const MEGABYTE = 1024 * 1024;

describe("notebookStorageShare", () => {
  it("shows only the open notebook and what is left of the quota for it", () => {
    const share = notebookStorageShare({
      totalUsedBytes: 2.9 * MEGABYTE,
      notebookBytes: 0,
      quotaBytes: 100 * MEGABYTE,
    });

    expect(share).toEqual({ usedBytes: 0, maxBytes: 97.1 * MEGABYTE });
  });

  it("keeps the whole quota as the limit when the user has no other notebook", () => {
    const share = notebookStorageShare({
      totalUsedBytes: 5 * MEGABYTE,
      notebookBytes: 5 * MEGABYTE,
      quotaBytes: 100 * MEGABYTE,
    });

    expect(share).toEqual({ usedBytes: 5 * MEGABYTE, maxBytes: 100 * MEGABYTE });
  });

  it("subtracts every other notebook, whatever the open one holds", () => {
    const share = notebookStorageShare({
      totalUsedBytes: 40 * MEGABYTE,
      notebookBytes: 10 * MEGABYTE,
      quotaBytes: 100 * MEGABYTE,
    });

    expect(share).toEqual({ usedBytes: 10 * MEGABYTE, maxBytes: 70 * MEGABYTE });
  });

  it("leaves nothing when the other notebooks occupy the whole quota", () => {
    const share = notebookStorageShare({
      totalUsedBytes: 100 * MEGABYTE,
      notebookBytes: 0,
      quotaBytes: 100 * MEGABYTE,
    });

    expect(share).toEqual({ usedBytes: 0, maxBytes: 0 });
  });

  it("never reports a negative limit", () => {
    const share = notebookStorageShare({
      totalUsedBytes: 120 * MEGABYTE,
      notebookBytes: 0,
      quotaBytes: 100 * MEGABYTE,
    });

    expect(share.maxBytes).toBe(0);
  });

  it("does not count other notebooks when the notebook holds more than the total says", () => {
    const share = notebookStorageShare({
      totalUsedBytes: 4 * MEGABYTE,
      notebookBytes: 6 * MEGABYTE,
      quotaBytes: 100 * MEGABYTE,
    });

    expect(share).toEqual({ usedBytes: 6 * MEGABYTE, maxBytes: 100 * MEGABYTE });
  });
});
