import { actingOwnerId } from "../domain/acting-owner";
import type { DemoKind } from "../domain/notebook-order";

export type OwnedNotebook = { ownerId: string; demoKind?: DemoKind };

// Implemented by the infrastructure layer with elevated rights, because the notebook may belong to
// somebody else. Null when there is no such notebook, throws when the storage is not reachable.
export type NotebookOwnerLookup = {
  ofNotebook(notebookId: string): Promise<OwnedNotebook | null>;
  ofSource(sourceId: string): Promise<OwnedNotebook | null>;
};

type Actor = { id: string; role: "admin" | "user" };

// A lookup that fails counts as "nothing found": the owner checks of the writes then refuse the
// access, so a failing lookup never opens a door. Ordinary users are never looked up, they cannot
// act for anybody else.
async function resolve(actor: Actor, find: () => Promise<OwnedNotebook | null>): Promise<string> {
  if (actor.role !== "admin") return actor.id;
  try {
    return actingOwnerId(actor, await find());
  } catch {
    return actor.id;
  }
}

export function actingOwnerForNotebook(
  actor: Actor,
  notebookId: string,
  deps: { owners: NotebookOwnerLookup },
): Promise<string> {
  return resolve(actor, () => deps.owners.ofNotebook(notebookId));
}

export function actingOwnerForSource(
  actor: Actor,
  sourceId: string,
  deps: { owners: NotebookOwnerLookup },
): Promise<string> {
  return resolve(actor, () => deps.owners.ofSource(sourceId));
}
