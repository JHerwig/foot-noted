import { describe, expect, it } from "vitest";
import { unreadablePagesMessage } from "./source-display";

describe("unreadablePagesMessage", () => {
  it("says nothing when every page has text", () => {
    expect(unreadablePagesMessage([])).toBeNull();
    expect(unreadablePagesMessage(undefined)).toBeNull();
  });

  it("names a single page in the singular", () => {
    const message = unreadablePagesMessage([4]);

    expect(message).toMatch(/^Seite 4 enthält keinen lesbaren Text/);
    expect(message).toContain("PDF mit digitalem Text");
  });

  it("names two or three pages in a sentence", () => {
    expect(unreadablePagesMessage([2, 7])).toMatch(/^Seiten 2 und 7 enthalten /);
    expect(unreadablePagesMessage([2, 7, 9])).toMatch(/^Seiten 2, 7 und 9 enthalten /);
  });

  it("shortens a long list", () => {
    expect(unreadablePagesMessage([1, 2, 3, 4, 5])).toMatch(/^Seiten 1, 2, 3, 4 und 5 enthalten /);
    expect(unreadablePagesMessage([1, 2, 3, 4, 5, 6, 7])).toMatch(
      /^Seiten 1, 2, 3, 4, 5 und 2 weitere enthalten /,
    );
  });
});
