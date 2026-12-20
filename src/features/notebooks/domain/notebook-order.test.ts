import { describe, expect, it } from "vitest";
import { demoFirst, type DemoKind } from "./notebook-order";

type Item = { name: string; demoKind?: DemoKind };

const names = (items: Item[]) => items.map((item) => item.name);

describe("demoFirst", () => {
  it("puts the demo before every other notebook and keeps the rest in their order", () => {
    const notebooks = [
      { name: "Neu" },
      { name: "Demo", demoKind: "shared" as const },
      { name: "Alt" },
    ];

    expect(names(demoFirst(notebooks))).toEqual(["Demo", "Neu", "Alt"]);
  });

  it("treats the copy of a user like the shared demo", () => {
    const notebooks = [{ name: "Neu" }, { name: "Demo", demoKind: "copy" as const }];

    expect(names(demoFirst(notebooks))).toEqual(["Demo", "Neu"]);
  });

  it("keeps the order when there is no demo", () => {
    const notebooks: Item[] = [{ name: "A" }, { name: "B" }];

    expect(names(demoFirst(notebooks))).toEqual(["A", "B"]);
  });

  it("does not change the list it is given", () => {
    const notebooks = [{ name: "Neu" }, { name: "Demo", demoKind: "shared" as const }];

    demoFirst(notebooks);

    expect(names(notebooks)).toEqual(["Neu", "Demo"]);
  });
});
