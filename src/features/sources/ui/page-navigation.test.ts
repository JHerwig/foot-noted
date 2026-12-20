import { describe, expect, it } from "vitest";
import { clampPage, showsPageNavigation } from "./page-navigation";

describe("clampPage", () => {
  it("keeps a page inside the document", () => {
    expect(clampPage(3, 10)).toBe(3);
    expect(clampPage(10, 10)).toBe(10);
  });

  it("stops at the first and the last page", () => {
    expect(clampPage(0, 10)).toBe(1);
    expect(clampPage(-4, 10)).toBe(1);
    expect(clampPage(11, 10)).toBe(10);
  });

  it("only knows the lower bound while the page count is unknown", () => {
    expect(clampPage(0, null)).toBe(1);
    expect(clampPage(99, null)).toBe(99);
  });

  it("falls back to the first page for something that is no number", () => {
    expect(clampPage(Number.NaN, 10)).toBe(1);
    expect(clampPage(Number.POSITIVE_INFINITY, 10)).toBe(1);
  });

  it("drops the decimals of a typed number", () => {
    expect(clampPage(2.9, 10)).toBe(2);
  });
});

describe("showsPageNavigation", () => {
  it("is hidden while the page count is unknown and for a single page", () => {
    expect(showsPageNavigation(null)).toBe(false);
    expect(showsPageNavigation(1)).toBe(false);
  });

  it("is shown from two pages on", () => {
    expect(showsPageNavigation(2)).toBe(true);
    expect(showsPageNavigation(30)).toBe(true);
  });
});
