import { z } from "zod";
import { NOTEBOOK_NAME_MAX_LENGTH, parseNotebookName } from "../domain/notebook-name";

export type Notebook = {
  id: string;
  name: string;
  // Zero until sources (M4) and questions (M5) exist.
  sourceCount: number;
  questionCount: number;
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
  | { status: "invalid-input"; fieldErrors: { name?: string } }
  | { status: "unavailable" };

export type GetNotebookResult =
  { status: "found"; notebook: Notebook } | { status: "not-found" } | { status: "unavailable" };

const NAME_MESSAGES = {
  empty: "Bitte gib einen Namen ein.",
  "too-long": `Der Name darf höchstens ${NOTEBOOK_NAME_MAX_LENGTH} Zeichen lang sein.`,
} as const;

const createInput = z.object({ name: z.string().catch("") });
const idSchema = z.uuid();

export async function listNotebooks(deps: {
  notebooks: NotebookRepository;
}): Promise<ListNotebooksResult> {
  try {
    return { status: "ok", notebooks: await deps.notebooks.list() };
  } catch {
    return { status: "unavailable" };
  }
}

export async function createNotebook(
  input: unknown,
  deps: { notebooks: NotebookRepository },
): Promise<CreateNotebookResult> {
  const name = parseNotebookName(createInput.parse(input ?? {}).name);
  if (!name.ok) {
    return { status: "invalid-input", fieldErrors: { name: NAME_MESSAGES[name.reason] } };
  }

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
  // Not an id means not a notebook. No need to bother the database.
  if (!idSchema.safeParse(id).success) return { status: "not-found" };

  try {
    const notebook = await deps.notebooks.find(id);
    return notebook ? { status: "found", notebook } : { status: "not-found" };
  } catch {
    return { status: "unavailable" };
  }
}
