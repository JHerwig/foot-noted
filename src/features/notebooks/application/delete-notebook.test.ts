import { describe, expect, it, vi } from "vitest";
import { deleteNotebook, type NotebookRemover } from "./delete-notebook";

const ID = "0b1a7a2e-6a4f-4c52-9d0e-6f1b7c2b9a10";

function remover(remove: NotebookRemover["remove"] = vi.fn().mockResolvedValue(true)) {
  return { remove } satisfies NotebookRemover;
}

describe("deleteNotebook", () => {
  it("deletes the notebook", async () => {
    const notebooks = remover();

    expect(await deleteNotebook(ID, { notebooks })).toEqual({ status: "deleted" });
    expect(notebooks.remove).toHaveBeenCalledWith(ID);
  });

  it("does not find a notebook that is not visible to the user", async () => {
    const notebooks = remover(vi.fn().mockResolvedValue(false));

    expect(await deleteNotebook(ID, { notebooks })).toEqual({ status: "not-found" });
  });

  it("does not ask the repository for something that cannot be an id", async () => {
    const notebooks = remover();

    expect(await deleteNotebook("beispiel", { notebooks })).toEqual({ status: "not-found" });
    expect(notebooks.remove).not.toHaveBeenCalled();
  });

  it("is unavailable when deleting fails", async () => {
    const notebooks = remover(vi.fn().mockRejectedValue(new Error("down")));

    expect(await deleteNotebook(ID, { notebooks })).toEqual({ status: "unavailable" });
  });
});
