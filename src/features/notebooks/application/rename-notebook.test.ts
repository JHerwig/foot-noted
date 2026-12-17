import { describe, expect, it, vi } from "vitest";
import type { Notebook } from "./notebooks";
import { renameNotebook, type NotebookRenamer } from "./rename-notebook";

const ID = "0b1a7a2e-6a4f-4c52-9d0e-6f1b7c2b9a10";
const RENAMED: Notebook = { id: ID, name: "Neuer Name", sourceCount: 0, questionCount: 0 };

function renamer(rename: NotebookRenamer["rename"] = vi.fn().mockResolvedValue(RENAMED)) {
  return { rename } satisfies NotebookRenamer;
}

describe("renameNotebook", () => {
  it("renames with the trimmed name", async () => {
    const notebooks = renamer();

    const result = await renameNotebook(ID, { name: "  Neuer Name " }, { notebooks });

    expect(result).toEqual({ status: "renamed", notebook: RENAMED });
    expect(notebooks.rename).toHaveBeenCalledWith(ID, "Neuer Name");
  });

  it("explains an invalid name at the field and renames nothing", async () => {
    const notebooks = renamer();

    expect(await renameNotebook(ID, { name: "  " }, { notebooks })).toEqual({
      status: "invalid-input",
      fieldErrors: { name: "Bitte gib einen Namen ein." },
    });
    expect(await renameNotebook(ID, { name: "a".repeat(81) }, { notebooks })).toEqual({
      status: "invalid-input",
      fieldErrors: { name: "Der Name darf höchstens 80 Zeichen lang sein." },
    });
    expect(notebooks.rename).not.toHaveBeenCalled();
  });

  it("treats missing form data like an empty name", async () => {
    const result = await renameNotebook(ID, undefined, { notebooks: renamer() });

    expect(result.status).toBe("invalid-input");
  });

  it("does not find a notebook that is not visible to the user", async () => {
    const notebooks = renamer(vi.fn().mockResolvedValue(null));

    expect(await renameNotebook(ID, { name: "x" }, { notebooks })).toEqual({ status: "not-found" });
  });

  it("does not ask the repository for something that cannot be an id", async () => {
    const notebooks = renamer();

    expect(await renameNotebook("beispiel", { name: "x" }, { notebooks })).toEqual({
      status: "not-found",
    });
    expect(notebooks.rename).not.toHaveBeenCalled();
  });

  it("is unavailable when renaming fails", async () => {
    const notebooks = renamer(vi.fn().mockRejectedValue(new Error("down")));

    expect(await renameNotebook(ID, { name: "x" }, { notebooks })).toEqual({
      status: "unavailable",
    });
  });
});
