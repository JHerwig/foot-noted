import { describe, expect, it } from "vitest";
import {
  createSharedDemo,
  sharedDemoExists,
  type CreateSharedDemoOutcome,
  type SharedDemoGateway,
} from "./shared-demo";

function gateway(overrides: Partial<SharedDemoGateway> = {}): SharedDemoGateway {
  return {
    exists: async () => false,
    create: async () => ({ status: "created", notebookId: "notebook-1" }),
    ...overrides,
  };
}

describe("sharedDemoExists", () => {
  it.each([true, false])("reports %s as it is", async (exists) => {
    expect(await sharedDemoExists({ demo: gateway({ exists: async () => exists }) })).toEqual({
      status: "ok",
      exists,
    });
  });

  it("reports unavailable when the storage cannot be reached", async () => {
    const demo = gateway({
      exists: async () => {
        throw new Error("down");
      },
    });

    expect(await sharedDemoExists({ demo })).toEqual({ status: "unavailable" });
  });
});

describe("createSharedDemo", () => {
  it.each<CreateSharedDemoOutcome>([
    { status: "created", notebookId: "notebook-1" },
    { status: "exists" },
    { status: "forbidden" },
  ])("passes on the outcome $status", async (outcome) => {
    expect(await createSharedDemo({ demo: gateway({ create: async () => outcome }) })).toEqual(
      outcome,
    );
  });

  it("reports unavailable when the storage cannot be reached", async () => {
    const demo = gateway({
      create: async () => {
        throw new Error("down");
      },
    });

    expect(await createSharedDemo({ demo })).toEqual({ status: "unavailable" });
  });
});
