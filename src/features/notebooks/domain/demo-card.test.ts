import { describe, expect, it } from "vitest";
import { demoCardState } from "./demo-card";

describe("demoCardState", () => {
  it.each([
    { isAdmin: true, sharedDemoExists: false, ownsCopy: false, expected: "create" },
    { isAdmin: true, sharedDemoExists: true, ownsCopy: false, expected: "none" },
    { isAdmin: false, sharedDemoExists: true, ownsCopy: false, expected: "copy" },
    { isAdmin: false, sharedDemoExists: true, ownsCopy: true, expected: "none" },
    { isAdmin: false, sharedDemoExists: false, ownsCopy: false, expected: "none" },
    { isAdmin: false, sharedDemoExists: false, ownsCopy: true, expected: "none" },
  ])(
    "is $expected for admin=$isAdmin, shared demo=$sharedDemoExists, own copy=$ownsCopy",
    ({ expected, ...input }) => {
      expect(demoCardState(input)).toBe(expected);
    },
  );
});
