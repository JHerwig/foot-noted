import { z } from "zod";

export type SourceSizeRow = { id: string; notebookId: string; sizeBytes: number };

// Implemented by the infrastructure layer as the signed-in user, so only their sources are
// visible. Without a notebook id it lists the sources of all their notebooks. Throws when the
// database is not reachable.
export type SourceSizeReader = {
  list(notebookId?: string): Promise<SourceSizeRow[]>;
};

export type SourceSizesResult =
  { status: "ok"; bytesBySourceId: Record<string, number> } | { status: "unavailable" };

export type NotebookStorageResult =
  { status: "ok"; bytesByNotebookId: Record<string, number> } | { status: "unavailable" };

const idSchema = z.uuid();

export async function getSourceSizes(
  notebookId: string,
  deps: { sizes: SourceSizeReader },
): Promise<SourceSizesResult> {
  if (!idSchema.safeParse(notebookId).success) return { status: "ok", bytesBySourceId: {} };

  try {
    const rows = await deps.sizes.list(notebookId);
    return {
      status: "ok",
      bytesBySourceId: Object.fromEntries(rows.map((row) => [row.id, row.sizeBytes])),
    };
  } catch {
    return { status: "unavailable" };
  }
}

// The sum of the announced sizes, the same number that counts against the storage quota.
export async function getNotebookStorage(deps: {
  sizes: SourceSizeReader;
}): Promise<NotebookStorageResult> {
  try {
    const bytesByNotebookId: Record<string, number> = {};
    for (const row of await deps.sizes.list()) {
      bytesByNotebookId[row.notebookId] = (bytesByNotebookId[row.notebookId] ?? 0) + row.sizeBytes;
    }
    return { status: "ok", bytesByNotebookId };
  } catch {
    return { status: "unavailable" };
  }
}
