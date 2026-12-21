import { describe, expect, it } from "vitest";
import { parseStoredCollapsed, serializeCollapsed } from "./sources-collapse";

describe("parseStoredCollapsed", () => {
  it("reads a stored collapsed state", () => {
    expect(parseStoredCollapsed("true")).toBe(true);
  });

  it.each([null, "false", "", "1", "yes", "{}"])("falls back to expanded for %j", (raw) => {
    expect(parseStoredCollapsed(raw)).toBe(false);
  });

  it("round-trips both states", () => {
    expect(parseStoredCollapsed(serializeCollapsed(true))).toBe(true);
    expect(parseStoredCollapsed(serializeCollapsed(false))).toBe(false);
  });
});
