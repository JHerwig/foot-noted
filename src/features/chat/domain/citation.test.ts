import { describe, expect, it } from "vitest";
import { MIN_QUOTE_CHARS, normalizeForQuote } from "@/shared/quote/quote-text";
import { quoteAppearsOnPage } from "./citation";

const PAGE =
  "Die Kündigungsfrist beträgt drei Monate zum Monatsende. Eine Kündi-\ngungsfrist von weniger Zeit ist unwirksam.";

describe("quoteAppearsOnPage", () => {
  it("confirms a quote that stands on the page word for word", () => {
    expect(quoteAppearsOnPage("Die Kündigungsfrist beträgt drei Monate", PAGE)).toBe(true);
  });

  it("ignores differences in white space and line breaks", () => {
    expect(quoteAppearsOnPage("drei   Monate\nzum Monatsende", PAGE)).toBe(true);
  });

  it("joins a word that was hyphenated at the end of a line", () => {
    expect(quoteAppearsOnPage("Eine Kündigungsfrist von weniger Zeit", PAGE)).toBe(true);
  });

  it("ignores typographic quotes and dashes", () => {
    const page = "Er sagte: \"Das gilt – ohne Ausnahme\" und 'ging' später.";

    expect(quoteAppearsOnPage("„Das gilt - ohne Ausnahme“", page)).toBe(true);
    expect(quoteAppearsOnPage("und ‚ging‘ später.", page)).toBe(true);
  });

  it("rejects a quote that is not on the page", () => {
    expect(quoteAppearsOnPage("Die Kündigungsfrist beträgt sechs Monate", PAGE)).toBe(false);
  });

  it("rejects a quote that is changed in a single word", () => {
    expect(quoteAppearsOnPage("Die Kündigungsfrist beträgt drei Wochen", PAGE)).toBe(false);
  });

  it("rejects a quote that is too short to prove anything", () => {
    const short = "Die".padEnd(MIN_QUOTE_CHARS - 1, "x");
    expect(quoteAppearsOnPage(short, `${short} steht hier`)).toBe(false);
    expect(quoteAppearsOnPage("", PAGE)).toBe(false);
  });

  it("is case sensitive, because a quote is verbatim", () => {
    expect(quoteAppearsOnPage("die kündigungsfrist beträgt drei monate", PAGE)).toBe(false);
  });
});

describe("normalizeForQuote", () => {
  it("removes soft hyphens and compatibility forms", () => {
    expect(normalizeForQuote("Kündi­gung ﬁnden")).toBe("Kündigung finden");
  });
});
