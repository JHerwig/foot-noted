import type { DemoKind } from "./notebook-order";

type Actor = { id: string; role: "admin" | "user" };

// Whose notebook an access acts on. Every write checks that the notebook belongs to the owner it
// is given, so giving the owner of the shared demo to an admin is all it takes to let admins work
// in it. Everyone else, and every other notebook, stays with the person who is signed in.
export function actingOwnerId(
  actor: Actor,
  notebook: { ownerId: string; demoKind?: DemoKind } | null,
): string {
  const isSharedDemoOfAdmin = actor.role === "admin" && notebook?.demoKind === "shared";
  return isSharedDemoOfAdmin ? notebook.ownerId : actor.id;
}
