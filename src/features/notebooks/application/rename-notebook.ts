import { isNotebookId, parseNameInput, type NotebookFieldErrors } from "./notebook-input";
import type { Notebook } from "./notebooks";

// Implemented by the infrastructure layer. Acts as the signed-in user, so a notebook of someone
// else is simply not there. Returns null then, and throws when the storage is not reachable.
export type NotebookRenamer = {
  rename(id: string, name: string): Promise<Notebook | null>;
};

export type RenameNotebookResult =
  | { status: "renamed"; notebook: Notebook }
  | { status: "invalid-input"; fieldErrors: NotebookFieldErrors }
  | { status: "not-found" }
  | { status: "unavailable" };

export async function renameNotebook(
  id: string,
  input: unknown,
  deps: { notebooks: NotebookRenamer },
): Promise<RenameNotebookResult> {
  if (!isNotebookId(id)) return { status: "not-found" };

  const name = parseNameInput(input);
  if (!name.ok) return { status: "invalid-input", fieldErrors: name.fieldErrors };

  try {
    const notebook = await deps.notebooks.rename(id, name.name);
    return notebook ? { status: "renamed", notebook } : { status: "not-found" };
  } catch {
    return { status: "unavailable" };
  }
}
