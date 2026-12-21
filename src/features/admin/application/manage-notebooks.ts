import { z } from "zod";
import type { Actor, UserDirectory } from "./manage-users";

// One notebook of a user as the admin sees it: numbers and a date, never the name, the files or
// the questions (docs/features.md, F9). The number counts the notebooks of the user in the order
// they were created. It only orients the admin and does not stand for the notebook itself.
export type NotebookOverview = {
  id: string;
  number: number;
  sourceCount: number;
  storageBytes: number;
  lastQuestionAt: Date | null;
};

// Implemented by the infrastructure layer with elevated rights. Throws on failure.
export type NotebookDirectory = {
  listNotebooks(userId: string): Promise<NotebookOverview[]>;
  notebookOwner(notebookId: string): Promise<string | null>;
  removeNotebook(notebookId: string): Promise<void>;
};

// The files of a notebook live outside the database. The paths are read before the notebook goes,
// because afterwards nothing says where they were. Removing files never fails loudly: what is left
// is not reachable through the app any more.
export type NotebookCleanup = {
  filesOf(notebookId: string, ownerId: string): Promise<string[]>;
  removeFiles(paths: string[]): Promise<void>;
};

const idSchema = z.uuid();

export type ListNotebooksResult =
  | { status: "ok"; notebooks: NotebookOverview[] }
  | { status: "forbidden" }
  | { status: "not-found" }
  | { status: "not-allowed" }
  | { status: "unavailable" };

export type DeleteNotebookResult =
  Exclude<ListNotebooksResult, { status: "ok" }> | { status: "done" };

function newestQuestionFirst(a: NotebookOverview, b: NotebookOverview): number {
  if (a.lastQuestionAt && b.lastQuestionAt) {
    return b.lastQuestionAt.getTime() - a.lastQuestionAt.getTime();
  }
  if (a.lastQuestionAt) return -1;
  return b.lastQuestionAt ? 1 : 0;
}

// The notebooks of an admin, and with them the shared demo, are not opened or deleted from here.
export async function listUserNotebooks(
  actor: Actor,
  userId: string,
  ctx: { users: Pick<UserDirectory, "list">; directory: NotebookDirectory },
): Promise<ListNotebooksResult> {
  if (actor.role !== "admin") return { status: "forbidden" };
  if (!idSchema.safeParse(userId).success) return { status: "not-found" };

  try {
    const user = (await ctx.users.list()).find((candidate) => candidate.id === userId);
    if (!user) return { status: "not-found" };
    if (user.role === "admin") return { status: "not-allowed" };
    const notebooks = await ctx.directory.listNotebooks(userId);
    return { status: "ok", notebooks: [...notebooks].sort(newestQuestionFirst) };
  } catch {
    return { status: "unavailable" };
  }
}

export async function deleteUserNotebook(
  actor: Actor,
  notebookId: string,
  ctx: {
    users: Pick<UserDirectory, "list">;
    directory: NotebookDirectory;
    cleanup: NotebookCleanup;
  },
): Promise<DeleteNotebookResult> {
  if (actor.role !== "admin") return { status: "forbidden" };
  if (!idSchema.safeParse(notebookId).success) return { status: "not-found" };

  try {
    const ownerId = await ctx.directory.notebookOwner(notebookId);
    if (!ownerId) return { status: "not-found" };
    const owner = (await ctx.users.list()).find((candidate) => candidate.id === ownerId);
    if (!owner || owner.role === "admin") return { status: "not-allowed" };

    const paths = await ctx.cleanup.filesOf(notebookId, ownerId);
    await ctx.directory.removeNotebook(notebookId);
    await ctx.cleanup.removeFiles(paths);
    return { status: "done" };
  } catch {
    return { status: "unavailable" };
  }
}
