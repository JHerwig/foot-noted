import { describe, expect, it } from "vitest";
import { locateQuote, normalizeForQuote } from "./quote-text";

describe("normalizeForQuote", () => {
  it("folds quotes, dashes, soft hyphens and whitespace", () => {
    expect(normalizeForQuote("  „Ein­fach“ – ‚so‘\n\tgut  ")).toBe(`"Einfach" - 'so' gut`);
  });

  it("joins a word that was hyphenated at the end of a line", () => {
    expect(normalizeForQuote("Kündi-\ngungsfrist")).toBe("Kündigungsfrist");
    expect(normalizeForQuote("E-Mail- Adresse")).toBe("E-Mail- Adresse");
  });

  it("applies the compatibility forms of unicode", () => {
    expect(normalizeForQuote("ﬁnden")).toBe("finden");
  });
});

describe("locateQuote", () => {
  const items = ["Die Kündigungsfrist beträgt", "drei Monate zum Monatsende.", "Danach endet es."];

  it("finds a quote inside one item and returns its offsets in the raw text", () => {
    const result = locateQuote(items, "Die Kündigungsfrist beträgt");

    expect(result).toEqual({ status: "found", ranges: [{ itemIndex: 0, start: 0, end: 27 }] });
  });

  it("finds a quote that runs over several items and clips it to each item", () => {
    const result = locateQuote(items, "beträgt drei Monate zum Monatsende");

    expect(result).toEqual({
      status: "found",
      ranges: [
        { itemIndex: 0, start: 20, end: 27 },
        { itemIndex: 1, start: 0, end: 26 },
      ],
    });
  });

  it("maps a quote through hyphenation and typographic differences", () => {
    const hyphenated = ["Die Kündi-", "gungsfrist ist „lang“ genug."];
    const result = locateQuote(hyphenated, 'Kündigungsfrist ist "lang" genug');

    expect(result.status).toBe("found");
    if (result.status !== "found") return;
    expect(result.ranges[0]).toEqual({ itemIndex: 0, start: 4, end: 10 });
    expect(result.ranges[1]?.itemIndex).toBe(1);
    expect(result.ranges[1]?.start).toBe(0);
  });

  it("does not find what is not on the page", () => {
    expect(locateQuote(items, "Die Miete beträgt tausend Euro")).toEqual({ status: "not-found" });
  });

  it("does not trust a quote that is too short to prove anything", () => {
    expect(locateQuote(items, "drei")).toEqual({ status: "not-found" });
  });

  it("refuses a quote that appears twice", () => {
    const twice = ["Die Frist beträgt drei Monate.", "Die Frist beträgt drei Monate."];

    expect(locateQuote(twice, "Die Frist beträgt drei Monate")).toEqual({ status: "ambiguous" });
  });

  it("keeps marks together with their letter when offsets shift", () => {
    const combined = ["Gerät ist ein Gerät aus Stahl"];
    const result = locateQuote(combined, "ist ein Gerät aus Stahl");

    expect(result).toEqual({ status: "found", ranges: [{ itemIndex: 0, start: 7, end: 30 }] });
  });
});
