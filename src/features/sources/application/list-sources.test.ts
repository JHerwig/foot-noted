import { describe, expect, it, vi } from "vitest";
import { listSources, type SourceReader, type SourceSummary } from "./list-sources";

const NOTEBOOK = "0b1a7a2e-6a4f-4c52-9d0e-6f1b7c2b9a10";
const SOURCE: SourceSummary = {
  id: "5c2d9e0a-1b3f-4a6c-8d7e-9f0a1b2c3d4e",
  name: "a.pdf",
  status: "processing",
  pageCount: null,
  failureReason: null,
  originalDate: null,
  originalDateOrigin: null,
};

describe("listSources", () => {
  it("returns the sources of the notebook", async () => {
    const sources: SourceReader = { listByNotebook: vi.fn().mockResolvedValue([SOURCE]) };

    expect(await listSources(NOTEBOOK, { sources })).toEqual({ status: "ok", sources: [SOURCE] });
    expect(sources.listByNotebook).toHaveBeenCalledWith(NOTEBOOK);
  });

  it("does not ask for something that cannot be a notebook id", async () => {
    const sources: SourceReader = { listByNotebook: vi.fn() };

    expect(await listSources("beispiel", { sources })).toEqual({ status: "ok", sources: [] });
    expect(sources.listByNotebook).not.toHaveBeenCalled();
  });

  it("is unavailable when reading fails", async () => {
    const sources: SourceReader = { listByNotebook: vi.fn().mockRejectedValue(new Error("down")) };

    expect(await listSources(NOTEBOOK, { sources })).toEqual({ status: "unavailable" });
  });
});
