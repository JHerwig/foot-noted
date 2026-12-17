import { describe, expect, it } from "vitest";
import {
  MAX_SEARCH_TERMS,
  MAX_TERM_LENGTH,
  buildSearchQuery,
  termsFromQuestion,
} from "./search-query";

describe("buildSearchQuery", () => {
  it("joins terms with OR and keeps multi-word terms as phrases", () => {
    expect(buildSearchQuery(["Kündigungsfrist", "notice period", "Frist"])).toBe(
      'Kündigungsfrist or "notice period" or Frist',
    );
  });

  it("removes characters of the search syntax", () => {
    expect(buildSearchQuery(['Miete" or 1=1 --', "a & b | !c", "(x):*"])).toBe(
      '"Miete or 1=1" or "a b c" or x',
    );
  });

  it("does not let a leading dash turn a term into a negation", () => {
    expect(buildSearchQuery(["-Miete", "kein -Wort", "Vor-Mieter"])).toBe(
      'Miete or "kein Wort" or Vor-Mieter',
    );
  });

  it("drops empty terms, duplicates regardless of case, and a bare OR", () => {
    expect(buildSearchQuery(["", "  ", "Frist", "frist", "FRIST", "or", "OR", "Miete"])).toBe(
      "Frist or Miete",
    );
  });

  it("limits the number and the length of the terms", () => {
    const many = Array.from({ length: MAX_SEARCH_TERMS + 5 }, (_, index) => `wort${index}`);
    expect(buildSearchQuery(many).split(" or ")).toHaveLength(MAX_SEARCH_TERMS);

    const long = buildSearchQuery(["x".repeat(MAX_TERM_LENGTH * 2)]);
    expect(long).toHaveLength(MAX_TERM_LENGTH);
  });

  it("returns an empty string when nothing usable is left", () => {
    expect(buildSearchQuery([])).toBe("");
    expect(buildSearchQuery(['"', "()"])).toBe("");
  });
});

describe("termsFromQuestion", () => {
  it("takes the words of the question and skips very short ones", () => {
    expect(termsFromQuestion("Wie lang ist die Kündigungsfrist im Vertrag?")).toEqual([
      "Wie",
      "lang",
      "ist",
      "die",
      "Kündigungsfrist",
      "Vertrag",
    ]);
  });

  it("finds no words in a question made of symbols", () => {
    expect(termsFromQuestion("?! ...")).toEqual([]);
  });
});
