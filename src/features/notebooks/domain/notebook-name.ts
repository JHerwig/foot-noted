// Kept in step with the check constraint in the notebooks migration.
export const NOTEBOOK_NAME_MAX_LENGTH = 80;

export type NotebookNameFailure = "empty" | "too-long";
export type NotebookNameResult =
  { ok: true; name: string } | { ok: false; reason: NotebookNameFailure };

export function parseNotebookName(raw: string): NotebookNameResult {
  const name = raw.trim();
  if (name.length === 0) return { ok: false, reason: "empty" };
  if (name.length > NOTEBOOK_NAME_MAX_LENGTH) return { ok: false, reason: "too-long" };
  return { ok: true, name };
}
