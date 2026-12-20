import { describe, expect, it } from "vitest";
import { notebookStorageUsage } from "./notebook-storage-usage";

const MEGABYTE = 1024 * 1024;
const total = (usedBytes: number) => ({
  status: "ok" as const,
  usedBytes,
  maxBytes: 100 * MEGABYTE,
});
const sizes = (bytesBySourceId: Record<string, number>) => ({
  status: "ok" as const,
  bytesBySourceId,
});

describe("notebookStorageUsage", () => {
  it("adds up the sources of the notebook and takes the other notebooks off the limit", () => {
    const usage = notebookStorageUsage(
      total(10 * MEGABYTE),
      sizes({ a: 2 * MEGABYTE, b: 3 * MEGABYTE }),
    );

    expect(usage).toEqual({ status: "ok", usedBytes: 5 * MEGABYTE, maxBytes: 95 * MEGABYTE });
  });

  it("shows an empty notebook next to the storage the others occupy", () => {
    const usage = notebookStorageUsage(total(3 * MEGABYTE), sizes({}));

    expect(usage).toEqual({ status: "ok", usedBytes: 0, maxBytes: 97 * MEGABYTE });
  });

  it("is unavailable when the storage of the user cannot be read", () => {
    expect(notebookStorageUsage({ status: "unavailable" }, sizes({}))).toEqual({
      status: "unavailable",
    });
  });

  it("is unavailable when the sources of the notebook cannot be read", () => {
    expect(notebookStorageUsage(total(MEGABYTE), { status: "unavailable" })).toEqual({
      status: "unavailable",
    });
  });
});
