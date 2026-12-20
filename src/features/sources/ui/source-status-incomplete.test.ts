import { describe, expect, it } from "vitest";
import { isIncomplete } from "./source-status";

describe("isIncomplete", () => {
  it("calls a ready source incomplete when pages have no text", () => {
    expect(isIncomplete("ready", [2, 4])).toBe(true);
  });

  it("does not call a ready source incomplete when every page has text", () => {
    expect(isIncomplete("ready", [])).toBe(false);
    expect(isIncomplete("ready", undefined)).toBe(false);
  });

  it("leaves the other states to their own badge", () => {
    expect(isIncomplete("failed", [1])).toBe(false);
    expect(isIncomplete("processing", [1])).toBe(false);
    expect(isIncomplete("uploading", [1])).toBe(false);
  });
});
