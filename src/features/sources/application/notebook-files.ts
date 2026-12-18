import { z } from "zod";

// Implemented by the infrastructure layer with elevated rights. Only the files of a notebook of
// this owner are returned. Throws when the database fails.
export type NotebookFileLister = {
  listPaths(notebookId: string, ownerId: string): Promise<string[]>;
};

// Implemented by the infrastructure layer (private bucket). Throws on failure.
export type FileRemover = {
  removeAll(paths: string[]): Promise<void>;
};

export type ListNotebookFilesResult = { status: "ok"; paths: string[] } | { status: "unavailable" };

const idSchema = z.uuid();

// Deleting a notebook removes its sources from the database, but not their files. The paths
// are read beforehand, because afterwards nothing says where they were.
export async function listNotebookFiles(
  notebookId: string,
  ctx: { ownerId: string; files: NotebookFileLister },
): Promise<ListNotebookFilesResult> {
  if (!idSchema.safeParse(notebookId).success) return { status: "ok", paths: [] };

  try {
    return { status: "ok", paths: await ctx.files.listPaths(notebookId, ctx.ownerId) };
  } catch {
    return { status: "unavailable" };
  }
}

export async function removeFiles(
  paths: string[],
  remover: FileRemover,
): Promise<"removed" | "unavailable"> {
  if (paths.length === 0) return "removed";

  try {
    await remover.removeAll(paths);
    return "removed";
  } catch {
    return "unavailable";
  }
}
