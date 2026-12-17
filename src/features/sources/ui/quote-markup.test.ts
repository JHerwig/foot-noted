import { describe, expect, it } from "vitest";
import { markupForItem } from "./quote-markup";

describe("markupForItem", () => {
  it("leaves an item without a range as escaped text", () => {
    expect(markupForItem("a < b & c", 3, [{ itemIndex: 0, start: 0, end: 1 }])).toBe(
      "a &lt; b &amp; c",
    );
  });

  it("marks only the range of the item", () => {
    expect(markupForItem("Die Frist ist lang", 1, [{ itemIndex: 1, start: 4, end: 9 }])).toBe(
      "Die <mark>Frist</mark> ist lang",
    );
  });

  it("escapes the text inside and around the mark so the PDF cannot inject markup", () => {
    expect(markupForItem('<img src=x onerror="a">', 0, [{ itemIndex: 0, start: 5, end: 10 }])).toBe(
      "&lt;img <mark>src=x</mark> onerror=&quot;a&quot;&gt;",
    );
  });
});
