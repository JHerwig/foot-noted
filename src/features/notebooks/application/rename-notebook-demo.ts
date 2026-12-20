import { isNotebookId, parseNameInput, type NotebookFieldErrors } from "./notebook-input";

export type DemoUpdateOutcome = "updated" | "not-found" | "forbidden" | "copy" | "demo-exists";

// Implemented by the infrastructure layer as the signed-in user. The database function judges the
// role. Throws when the storage is not reachable.
export type DemoUpdater = {
  update(input: {
    notebookId: string;
    name: string;
    shared: boolean;
    replace: boolean;
  }): Promise<DemoUpdateOutcome>;
};

export type RenameWithDemoResult =
  | { status: "updated" }
  | { status: "invalid-input"; fieldErrors: NotebookFieldErrors }
  | { status: "not-found" }
  // Only admins decide about the demo.
  | { status: "forbidden" }
  // A copy cannot become the demo.
  | { status: "copy" }
  // There is another shared demo and the admin did not confirm the swap.
  | { status: "demo-exists" }
  | { status: "unavailable" };

// An admin renames a notebook and decides in the same step whether it is the shared demo.
export async function renameWithDemo(
  id: string,
  input: { name: unknown; shared: boolean; replace: boolean },
  deps: { demo: DemoUpdater },
): Promise<RenameWithDemoResult> {
  if (!isNotebookId(id)) return { status: "not-found" };

  const name = parseNameInput({ name: input.name });
  if (!name.ok) return { status: "invalid-input", fieldErrors: name.fieldErrors };

  try {
    const outcome = await deps.demo.update({
      notebookId: id,
      name: name.name,
      shared: input.shared,
      replace: input.replace,
    });
    return outcome === "updated" ? { status: "updated" } : { status: outcome };
  } catch {
    return { status: "unavailable" };
  }
}
