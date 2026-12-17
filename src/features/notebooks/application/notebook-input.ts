import { z } from "zod";
import { NOTEBOOK_NAME_MAX_LENGTH, parseNotebookName } from "../domain/notebook-name";

export type NotebookFieldErrors = { name?: string };

const NAME_MESSAGES = {
  empty: "Bitte gib einen Namen ein.",
  "too-long": `Der Name darf höchstens ${NOTEBOOK_NAME_MAX_LENGTH} Zeichen lang sein.`,
} as const;

const nameInput = z.object({ name: z.string().catch("") });
const idSchema = z.uuid();

// Form data is untrusted: anything that is not a string counts as an empty name.
export function parseNameInput(
  input: unknown,
): { ok: true; name: string } | { ok: false; fieldErrors: NotebookFieldErrors } {
  const name = parseNotebookName(nameInput.parse(input ?? {}).name);
  return name.ok ? name : { ok: false, fieldErrors: { name: NAME_MESSAGES[name.reason] } };
}

// Not an id means not a notebook. No need to bother the database.
export function isNotebookId(id: string): boolean {
  return idSchema.safeParse(id).success;
}
