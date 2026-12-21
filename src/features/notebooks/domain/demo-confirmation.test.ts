import { describe, expect, it } from "vitest";
import { demoConfirmation } from "./demo-confirmation";

describe("demoConfirmation", () => {
  it("asks before the demo is swapped and names the one that is replaced", () => {
    const confirmation = demoConfirmation({
      wasShared: false,
      shared: true,
      otherDemoName: "Mietrecht",
    });

    expect(confirmation).toMatchObject({ kind: "swap", title: "Demo tauschen?" });
    expect(confirmation?.text).toContain("Mietrecht");
  });

  it("asks before the demo is taken back and says what users lose", () => {
    const confirmation = demoConfirmation({ wasShared: true, shared: false });

    expect(confirmation?.kind).toBe("disable");
    expect(confirmation?.text).toContain("keine Demo mehr");
  });

  it.each([
    { wasShared: false, shared: true },
    { wasShared: false, shared: false, otherDemoName: "Demo" },
    { wasShared: true, shared: true, otherDemoName: "Demo" },
  ])("asks nothing for %o", (input) => {
    expect(demoConfirmation(input)).toBeNull();
  });
});
