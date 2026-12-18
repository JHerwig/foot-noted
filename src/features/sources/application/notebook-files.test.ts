import { describe, expect, it } from "vitest";
import { listNotebookFiles, removeFiles } from "./notebook-files";

const NOTEBOOK_ID = "44444444-4444-4444-8444-444444444444";
const OWNER = "11111111-1111-4111-8111-111111111111";

describe("listNotebookFiles", () => {
  it("returns the paths of the notebook", async () => {
    const files = { listPaths: () => Promise.resolve(["a.pdf", "b.pdf"]) };

    expect(await listNotebookFiles(NOTEBOOK_ID, { ownerId: OWNER, files })).toEqual({
      status: "ok",
      paths: ["a.pdf", "b.pdf"],
    });
  });

  it("asks only for the notebook of this owner", async () => {
    const asked: string[][] = [];
    const files = {
      listPaths(notebookId: string, ownerId: string) {
        asked.push([notebookId, ownerId]);
        return Promise.resolve([]);
      },
    };

    await listNotebookFiles(NOTEBOOK_ID, { ownerId: OWNER, files });

    expect(asked).toEqual([[NOTEBOOK_ID, OWNER]]);
  });

  it("finds no files for an id that is not a UUID", async () => {
    const files = { listPaths: () => Promise.reject(new Error("must not be asked")) };

    expect(await listNotebookFiles("nope", { ownerId: OWNER, files })).toEqual({
      status: "ok",
      paths: [],
    });
  });

  it("reports an unreachable database", async () => {
    const files = { listPaths: () => Promise.reject(new Error("db")) };

    expect(await listNotebookFiles(NOTEBOOK_ID, { ownerId: OWNER, files })).toEqual({
      status: "unavailable",
    });
  });
});

describe("removeFiles", () => {
  it("removes all files in one call", async () => {
    const removed: string[][] = [];
    const remover = {
      removeAll(paths: string[]) {
        removed.push(paths);
        return Promise.resolve();
      },
    };

    expect(await removeFiles(["a", "b"], remover)).toBe("removed");
    expect(removed).toEqual([["a", "b"]]);
  });

  it("does not call the storage when there is nothing to remove", async () => {
    const remover = { removeAll: () => Promise.reject(new Error("must not be called")) };

    expect(await removeFiles([], remover)).toBe("removed");
  });

  it("reports a storage failure", async () => {
    const remover = { removeAll: () => Promise.reject(new Error("storage")) };

    expect(await removeFiles(["a"], remover)).toBe("unavailable");
  });
});
