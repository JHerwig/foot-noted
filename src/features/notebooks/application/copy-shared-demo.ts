export type FilePair = { from: string; to: string };

export type CopyRowsOutcome =
  | { status: "copied"; notebookId: string; files: FilePair[] }
  // No shared demo exists, so there is nothing to copy.
  | { status: "no-demo" }
  // The user has a copy already.
  | { status: "has-copy" }
  // Admins share the demo, they do not copy it.
  | { status: "forbidden" }
  // The files of the demo would not fit into the storage of the user.
  | { status: "quota-exceeded" };

// Implemented by the infrastructure layer with elevated rights. Throws when the database fails.
export type DemoCopyStore = {
  // Copies the rows of the shared demo in one transaction and names the files that belong to them.
  copyRows(userId: string): Promise<CopyRowsOutcome>;
  // Removes a notebook of the user, with its rows.
  discard(notebookId: string, userId: string): Promise<void>;
};

// Implemented by the infrastructure layer (private bucket). Throws on failure.
export type FileCopier = {
  copy(pairs: FilePair[]): Promise<void>;
  removeAll(paths: string[]): Promise<void>;
};

export type CopySharedDemoResult =
  | { status: "copied"; notebookId: string }
  | Exclude<CopyRowsOutcome, { status: "copied" }>
  | { status: "unavailable" };

// The rows are copied first, because they decide whether the copy is allowed at all. When a file
// cannot be copied afterwards, the notebook and the files copied so far are removed again, so that
// no half notebook remains.
export async function copySharedDemo(
  userId: string,
  deps: { store: DemoCopyStore; files: FileCopier },
): Promise<CopySharedDemoResult> {
  let rows: CopyRowsOutcome;
  try {
    rows = await deps.store.copyRows(userId);
  } catch {
    return { status: "unavailable" };
  }
  if (rows.status !== "copied") return rows;

  try {
    await deps.files.copy(rows.files);
    return { status: "copied", notebookId: rows.notebookId };
  } catch {
    // Both steps run even when the first fails, and the user hears "unavailable" in every case.
    await Promise.allSettled([
      deps.store.discard(rows.notebookId, userId),
      deps.files.removeAll(rows.files.map((pair) => pair.to)),
    ]);
    return { status: "unavailable" };
  }
}
