import { isNotebookId } from "./notebook-input";

// Implemented by the infrastructure layer. Acts as the signed-in user, so a notebook of someone
// else is simply not there. Returns false then, and throws when the storage is not reachable.
export type NotebookRemover = {
  remove(id: string): Promise<boolean>;
};

export type DeleteNotebookResult =
  { status: "deleted" } | { status: "not-found" } | { status: "unavailable" };

export async function deleteNotebook(
  id: string,
  deps: { notebooks: NotebookRemover },
): Promise<DeleteNotebookResult> {
  if (!isNotebookId(id)) return { status: "not-found" };

  try {
    return (await deps.notebooks.remove(id)) ? { status: "deleted" } : { status: "not-found" };
  } catch {
    return { status: "unavailable" };
  }
}
