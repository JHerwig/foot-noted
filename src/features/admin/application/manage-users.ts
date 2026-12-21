import { z } from "zod";

export type UserOverview = {
  id: string;
  username: string;
  role: "user" | "admin";
  isProtected: boolean;
  operatorKeyApproved: boolean;
  notebookCount: number;
  storageBytes: number;
  lastSignInAt: Date | null;
};

// Implemented by the infrastructure layer with elevated rights. It never exposes contents of
// other users, only counts and sizes (docs/features.md, F9). Throws on failure.
export type UserDirectory = {
  list(): Promise<UserOverview[]>;
  setOperatorKeyApproved(userId: string, approved: boolean): Promise<void>;
  setProtected(userId: string, isProtected: boolean): Promise<void>;
  // The protection trigger of the database still refuses admins and protected users.
  remove(userId: string): Promise<void>;
};

// The caller passes the role it got from the session. Every use case checks it again, so that a
// forgotten check in a page cannot hand an ordinary user an admin function.
export type Actor = { role: "user" | "admin" };

const idSchema = z.uuid();

export type ListUsersResult =
  { status: "ok"; users: UserOverview[] } | { status: "forbidden" } | { status: "unavailable" };

export async function listUsers(actor: Actor, directory: UserDirectory): Promise<ListUsersResult> {
  if (actor.role !== "admin") return { status: "forbidden" };
  try {
    return { status: "ok", users: await directory.list() };
  } catch {
    return { status: "unavailable" };
  }
}

export type ChangeResult =
  | { status: "done" }
  | { status: "forbidden" }
  | { status: "not-found" }
  | { status: "not-allowed" }
  | { status: "unavailable" };

type Change = {
  // Whether the change may be made to this user.
  allowed(user: UserOverview): boolean;
  apply(directory: UserDirectory, userId: string): Promise<void>;
};

async function change(
  actor: Actor,
  userId: string,
  directory: UserDirectory,
  what: Change,
): Promise<ChangeResult> {
  if (actor.role !== "admin") return { status: "forbidden" };
  if (!idSchema.safeParse(userId).success) return { status: "not-found" };

  try {
    const user = (await directory.list()).find((candidate) => candidate.id === userId);
    if (!user) return { status: "not-found" };
    if (!what.allowed(user)) return { status: "not-allowed" };
    await what.apply(directory, userId);
    return { status: "done" };
  } catch {
    return { status: "unavailable" };
  }
}

export function setOperatorKeyApproval(
  actor: Actor,
  userId: string,
  approved: boolean,
  directory: UserDirectory,
): Promise<ChangeResult> {
  return change(actor, userId, directory, {
    allowed: () => true,
    apply: (target, id) => target.setOperatorKeyApproved(id, approved),
  });
}

export function setProtection(
  actor: Actor,
  userId: string,
  isProtected: boolean,
  directory: UserDirectory,
): Promise<ChangeResult> {
  return change(actor, userId, directory, {
    allowed: () => true,
    apply: (target, id) => target.setProtected(id, isProtected),
  });
}

// Admins and protected users cannot be deleted, by anyone (docs/features.md, F9).
export function deleteUser(
  actor: Actor,
  userId: string,
  directory: UserDirectory,
): Promise<ChangeResult> {
  return change(actor, userId, directory, {
    allowed: (user) => user.role !== "admin" && !user.isProtected,
    apply: (target, id) => target.remove(id),
  });
}
