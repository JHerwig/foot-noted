// Which demo a notebook is: the shared demo of the admins, or the copy of it that a user owns.
export type DemoKind = "shared" | "copy";

// A demo notebook always comes first. The other notebooks keep the order they have, and so do
// several demos among each other, which only happens for different users.
export function demoFirst<T extends { demoKind?: DemoKind }>(notebooks: readonly T[]): T[] {
  return [...notebooks].sort((a, b) => Number(Boolean(b.demoKind)) - Number(Boolean(a.demoKind)));
}
