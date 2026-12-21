import { z } from "zod";
import type { ListNotebookFilesResult } from "./notebook-files";

// Implemented by the infrastructure layer with elevated rights. Returns the files of all
// notebooks this user owns. Throws when the database fails.
export type UserFileLister = {
  listPathsOfOwner(ownerId: string): Promise<string[]>;
};

const idSchema = z.uuid();

// Deleting an account removes the sources from the database through the cascade, but not their
// files. The paths are read beforehand, because afterwards nothing says where they were.
export async function listUserFiles(
  ownerId: string,
  ctx: { files: UserFileLister },
): Promise<ListNotebookFilesResult> {
  if (!idSchema.safeParse(ownerId).success) return { status: "ok", paths: [] };

  try {
    return { status: "ok", paths: await ctx.files.listPathsOfOwner(ownerId) };
  } catch {
    return { status: "unavailable" };
  }
}
