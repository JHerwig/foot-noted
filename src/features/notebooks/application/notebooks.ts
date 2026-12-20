import { demoFirst, type DemoKind } from "../domain/notebook-order";
import { isNotebookId, parseNameInput, type NotebookFieldErrors } from "./notebook-input";

export type Notebook = {
  id: string;
  name: string;
  sourceCount: number;
  // Zero until questions (M5) exist.
  questionCount: number;
  // Missing for an ordinary notebook.
  demoKind?: DemoKind;
};

// Implemented by the infrastructure layer, faked in tests. It acts as the signed-in user, so only
// that user's notebooks are ever visible. Throws when the storage is not reachable.
export type NotebookRepository = {
  list(): Promise<Notebook[]>;
  create(name: string): Promise<Notebook>;
  find(id: string): Promise<Notebook | null>;
};

export type ListNotebooksResult =
  { status: "ok"; notebooks: Notebook[] } | { status: "unavailable" };

export type CreateNotebookResult =
  | { status: "created"; notebook: Notebook }
  | { status: "invalid-input"; fieldErrors: NotebookFieldErrors }
  | { status: "unavailable" };

export type GetNotebookResult =
  { status: "found"; notebook: Notebook } | { status: "not-found" } | { status: "unavailable" };

export async function listNotebooks(deps: {
  notebooks: NotebookRepository;
}): Promise<ListNotebooksResult> {
  try {
    return { status: "ok", notebooks: demoFirst(await deps.notebooks.list()) };
  } catch {
    return { status: "unavailable" };
  }
}

export async function createNotebook(
  input: unknown,
  deps: { notebooks: NotebookRepository },
): Promise<CreateNotebookResult> {
  const name = parseNameInput(input);
  if (!name.ok) return { status: "invalid-input", fieldErrors: name.fieldErrors };

  try {
    return { status: "created", notebook: await deps.notebooks.create(name.name) };
  } catch {
    return { status: "unavailable" };
  }
}

export async function getNotebook(
  id: string,
  deps: { notebooks: NotebookRepository },
): Promise<GetNotebookResult> {
  if (!isNotebookId(id)) return { status: "not-found" };

  try {
    const notebook = await deps.notebooks.find(id);
    return notebook ? { status: "found", notebook } : { status: "not-found" };
  } catch {
    return { status: "unavailable" };
  }
}
