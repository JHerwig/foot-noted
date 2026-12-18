import { describe, expect, it } from "vitest";
import { navItemClass } from "./nav-styles";

describe("navItemClass", () => {
  it("keeps every variant at least 44px high and wide", () => {
    for (const variant of ["horizontal", "vertical"] as const) {
      expect(navItemClass(variant)).toContain("min-h-11");
      expect(navItemClass(variant)).toContain("min-w-11");
    }
  });

  it("marks the active entry", () => {
    expect(navItemClass("horizontal", true)).toContain("bg-secondary");
    expect(navItemClass("horizontal")).not.toContain("bg-secondary");
  });

  it("lets every entry take the space its parent offers", () => {
    expect(navItemClass("vertical")).toContain("flex-auto");
    expect(navItemClass("horizontal")).toContain("flex-auto");
  });

  it("arranges the label beside or below the icon", () => {
    expect(navItemClass("vertical")).toContain("flex-col");
    expect(navItemClass("horizontal")).not.toContain("flex-col");
  });

  it("lets the parent override the look", () => {
    const className = navItemClass("horizontal", false, "gap-3 text-base");
    expect(className).toContain("text-base");
    expect(className).not.toContain("text-sm");
    expect(className).toContain("gap-3");
    expect(className).not.toContain("gap-2");
  });
});
