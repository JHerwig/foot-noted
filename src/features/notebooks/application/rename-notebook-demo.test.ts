import { describe, expect, it, vi } from "vitest";
import { renameWithDemo, type DemoUpdater } from "./rename-notebook-demo";

const ID = "11111111-1111-4111-8111-111111111111";

function updater(outcome: Awaited<ReturnType<DemoUpdater["update"]>> = "updated") {
  return { update: vi.fn().mockResolvedValue(outcome) } satisfies DemoUpdater;
}

describe("renameWithDemo", () => {
  it("hands the trimmed name, the switch and the permission to replace to the database", async () => {
    const demo = updater();

    const result = await renameWithDemo(
      ID,
      { name: "  Demo  ", shared: true, replace: true },
      { demo },
    );

    expect(result).toEqual({ status: "updated" });
    expect(demo.update).toHaveBeenCalledWith({
      notebookId: ID,
      name: "Demo",
      shared: true,
      replace: true,
    });
  });

  it("explains an empty name and does not call the database", async () => {
    const demo = updater();

    const result = await renameWithDemo(
      ID,
      { name: "  ", shared: false, replace: false },
      { demo },
    );

    expect(result).toMatchObject({
      status: "invalid-input",
      fieldErrors: { name: expect.any(String) },
    });
    expect(demo.update).not.toHaveBeenCalled();
  });

  it("does not look for something that is no notebook id", async () => {
    const demo = updater();

    expect(
      await renameWithDemo("x", { name: "Demo", shared: false, replace: false }, { demo }),
    ).toEqual({ status: "not-found" });
    expect(demo.update).not.toHaveBeenCalled();
  });

  it.each([
    ["not-found", { status: "not-found" }],
    ["forbidden", { status: "forbidden" }],
    ["copy", { status: "copy" }],
    ["demo-exists", { status: "demo-exists" }],
  ] as const)("passes the outcome %s on", async (outcome, expected) => {
    const result = await renameWithDemo(
      ID,
      { name: "Demo", shared: true, replace: false },
      { demo: updater(outcome) },
    );

    expect(result).toEqual(expected);
  });

  it("is unavailable when the database fails", async () => {
    const demo = { update: vi.fn().mockRejectedValue(new Error("down")) };

    expect(
      await renameWithDemo(ID, { name: "Demo", shared: false, replace: false }, { demo }),
    ).toEqual({ status: "unavailable" });
  });
});
