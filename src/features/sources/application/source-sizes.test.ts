import { describe, expect, it, vi } from "vitest";
import { getNotebookStorage, getSourceSizes, type SourceSizeReader } from "./source-sizes";

const NOTEBOOK = "0b1a7a2e-6a4f-4c52-9d0e-6f1b7c2b9a10";
const OTHER_NOTEBOOK = "7d3c1e2f-4b5a-4c6d-8e9f-0a1b2c3d4e5f";
const ROWS = [
  { id: "s1", notebookId: NOTEBOOK, sizeBytes: 100 },
  { id: "s2", notebookId: NOTEBOOK, sizeBytes: 250 },
  { id: "s3", notebookId: OTHER_NOTEBOOK, sizeBytes: 40 },
];

function reader(rows = ROWS): SourceSizeReader {
  return { list: vi.fn().mockResolvedValue(rows) };
}

describe("getSourceSizes", () => {
  it("returns the size of each source of the notebook", async () => {
    const sizes = reader(ROWS.filter((row) => row.notebookId === NOTEBOOK));

    expect(await getSourceSizes(NOTEBOOK, { sizes })).toEqual({
      status: "ok",
      bytesBySourceId: { s1: 100, s2: 250 },
    });
    expect(sizes.list).toHaveBeenCalledWith(NOTEBOOK);
  });

  it("does not ask for something that cannot be a notebook id", async () => {
    const sizes = reader();

    expect(await getSourceSizes("beispiel", { sizes })).toEqual({
      status: "ok",
      bytesBySourceId: {},
    });
    expect(sizes.list).not.toHaveBeenCalled();
  });

  it("is unavailable when reading fails", async () => {
    const sizes: SourceSizeReader = { list: vi.fn().mockRejectedValue(new Error("down")) };

    expect(await getSourceSizes(NOTEBOOK, { sizes })).toEqual({ status: "unavailable" });
  });
});

describe("getNotebookStorage", () => {
  it("sums the sizes of the sources per notebook", async () => {
    expect(await getNotebookStorage({ sizes: reader() })).toEqual({
      status: "ok",
      bytesByNotebookId: { [NOTEBOOK]: 350, [OTHER_NOTEBOOK]: 40 },
    });
  });

  it("has no entry for a notebook without sources", async () => {
    expect(await getNotebookStorage({ sizes: reader([]) })).toEqual({
      status: "ok",
      bytesByNotebookId: {},
    });
  });

  it("is unavailable when reading fails", async () => {
    const sizes: SourceSizeReader = { list: vi.fn().mockRejectedValue(new Error("down")) };

    expect(await getNotebookStorage({ sizes })).toEqual({ status: "unavailable" });
  });
});
