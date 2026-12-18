import { describe, expect, it } from "vitest";
import { navItemClass } from "./nav-styles";

describe("navItemClass", () => {
  it("keeps every variant at least 44px high", () => {
    for (const variant of ["header", "bottom", "sheet"] as const) {
      expect(navItemClass(variant)).toContain("min-h-11");
    }
  });

  it("marks the active entry", () => {
    expect(navItemClass("header", true)).toContain("bg-secondary");
    expect(navItemClass("header")).not.toContain("bg-secondary");
  });

  it("lets the bottom navigation entries share the width", () => {
    expect(navItemClass("bottom")).toContain("flex-1");
    expect(navItemClass("header")).not.toContain("flex-1");
  });
});
