import { describe, expect, it, vi } from "vitest";
import {
  copySharedDemo,
  type DemoCopyStore,
  type FileCopier,
  type FilePair,
} from "./copy-shared-demo";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const NOTEBOOK_ID = "22222222-2222-4222-8222-222222222222";
const FILES: FilePair[] = [
  { from: "admin/demo/a.pdf", to: "user/copy/a.pdf" },
  { from: "admin/demo/b.pdf", to: "user/copy/b.pdf" },
];

function fakes(overrides: { store?: Partial<DemoCopyStore>; files?: Partial<FileCopier> } = {}) {
  const store: DemoCopyStore = {
    copyRows: vi
      .fn()
      .mockResolvedValue({ status: "copied", notebookId: NOTEBOOK_ID, files: FILES }),
    discard: vi.fn().mockResolvedValue(undefined),
    ...overrides.store,
  };
  const files: FileCopier = {
    copy: vi.fn().mockResolvedValue(undefined),
    removeAll: vi.fn().mockResolvedValue(undefined),
    ...overrides.files,
  };
  return { store, files };
}

describe("copySharedDemo", () => {
  it("copies the rows for the user and then the files, and names the new notebook", async () => {
    const deps = fakes();

    const result = await copySharedDemo(USER_ID, deps);

    expect(result).toEqual({ status: "copied", notebookId: NOTEBOOK_ID });
    expect(deps.store.copyRows).toHaveBeenCalledWith(USER_ID);
    expect(deps.files.copy).toHaveBeenCalledWith(FILES);
    expect(deps.store.discard).not.toHaveBeenCalled();
  });

  it.each(["no-demo", "has-copy", "forbidden", "quota-exceeded"] as const)(
    "passes %s on and touches no file",
    async (status) => {
      const deps = fakes({ store: { copyRows: vi.fn().mockResolvedValue({ status }) } });

      expect(await copySharedDemo(USER_ID, deps)).toEqual({ status });
      expect(deps.files.copy).not.toHaveBeenCalled();
    },
  );

  it("is unavailable when the database fails", async () => {
    const deps = fakes({ store: { copyRows: vi.fn().mockRejectedValue(new Error("down")) } });

    expect(await copySharedDemo(USER_ID, deps)).toEqual({ status: "unavailable" });
    expect(deps.files.copy).not.toHaveBeenCalled();
  });

  it("removes the notebook and the files it got so far when a file cannot be copied", async () => {
    const deps = fakes({ files: { copy: vi.fn().mockRejectedValue(new Error("storage")) } });

    const result = await copySharedDemo(USER_ID, deps);

    expect(result).toEqual({ status: "unavailable" });
    expect(deps.store.discard).toHaveBeenCalledWith(NOTEBOOK_ID, USER_ID);
    expect(deps.files.removeAll).toHaveBeenCalledWith(["user/copy/a.pdf", "user/copy/b.pdf"]);
  });

  it("still reports unavailable, and cleans up the rest, when one cleanup step fails", async () => {
    const deps = fakes({
      store: { discard: vi.fn().mockRejectedValue(new Error("database")) },
      files: { copy: vi.fn().mockRejectedValue(new Error("storage")) },
    });

    expect(await copySharedDemo(USER_ID, deps)).toEqual({ status: "unavailable" });
    expect(deps.files.removeAll).toHaveBeenCalled();
  });

  it("copies no files for a demo without sources", async () => {
    const deps = fakes({
      store: {
        copyRows: vi
          .fn()
          .mockResolvedValue({ status: "copied", notebookId: NOTEBOOK_ID, files: [] }),
      },
    });

    expect(await copySharedDemo(USER_ID, deps)).toEqual({
      status: "copied",
      notebookId: NOTEBOOK_ID,
    });
    expect(deps.files.copy).toHaveBeenCalledWith([]);
  });
});
