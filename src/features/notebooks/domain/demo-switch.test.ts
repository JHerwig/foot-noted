import { describe, expect, it } from "vitest";
import { demoSwitchFor } from "./demo-switch";

const own = { id: "own", name: "Mietrecht" };
const shared = { id: "demo", name: "Demo", demoKind: "shared" as const };
const copy = { id: "copy", name: "Kopie", demoKind: "copy" as const };

describe("demoSwitchFor", () => {
  it("gives users no switch", () => {
    expect(demoSwitchFor(own, [own, shared], { isAdmin: false })).toBeUndefined();
  });

  it("gives an admin the switch of an ordinary notebook, and names the demo that would be swapped", () => {
    expect(demoSwitchFor(own, [shared, own], { isAdmin: true })).toEqual({
      initial: false,
      otherDemoName: "Demo",
    });
  });

  it("has nothing to swap while there is no shared demo", () => {
    expect(demoSwitchFor(own, [own], { isAdmin: true })).toEqual({
      initial: false,
      otherDemoName: undefined,
    });
  });

  it("gives an admin the switch of the shared demo, switched on, with nothing to swap", () => {
    expect(demoSwitchFor(shared, [shared, own], { isAdmin: true })).toEqual({
      initial: true,
      otherDemoName: undefined,
    });
  });

  it("gives no switch to a copy", () => {
    expect(demoSwitchFor(copy, [copy, shared], { isAdmin: true })).toBeUndefined();
  });
});
