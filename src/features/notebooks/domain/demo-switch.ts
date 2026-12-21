import type { DemoKind } from "./notebook-order";

type Item = { id: string; name: string; demoKind?: DemoKind };

// What the rename dialog of a notebook offers about the demo: nothing for users and for copies, for
// admins the switch and, if another notebook is the shared demo, its name for the question.
export function demoSwitchFor(
  notebook: Item,
  notebooks: readonly Item[],
  options: { isAdmin: boolean },
): { initial: boolean; otherDemoName: string | undefined } | undefined {
  if (!options.isAdmin || notebook.demoKind === "copy") return undefined;

  const sharedDemo = notebooks.find((item) => item.demoKind === "shared");
  return {
    initial: notebook.demoKind === "shared",
    otherDemoName: sharedDemo && sharedDemo.id !== notebook.id ? sharedDemo.name : undefined,
  };
}
